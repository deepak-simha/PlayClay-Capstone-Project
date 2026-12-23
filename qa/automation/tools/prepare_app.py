"""Prepare QA copies of the developers' SPA and BFF (read-only sources).

The developer folders are never written to. This script copies
`playclay-app/` and `capstone-bff/` into the git-ignored `qa/.work/`
folder, installs their locked dependencies there and builds the SPA.

    python tools/prepare_app.py spa             # qa/.work/spa/dist/...
    python tools/prepare_app.py bff             # qa/.work/bff (npm ci only)
    python tools/prepare_app.py mutant          # qa/.work/spa-mutant with MOCK_BUGS applied

MOCK_BUGS (comma list, default: all) selects planted bugs for the mutant
build. Each bug is a small text edit in the QA copy only. See MUTATIONS.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

QA = Path(__file__).resolve().parents[2]
REPO = QA.parent
WORK = QA / ".work"
SKIP = {"node_modules", "dist", ".angular", "coverage", "playwright-report", "test-results"}

# id -> (relative file in playclay-app, old text, new text, description)
MUTATIONS: dict[str, tuple[str, str, str, str]] = {
    "completeness_drops_rating": (
        "src/assets/config/completeness-fields.json",
        '    { "label": "Rating", "keys": ["rating"] },\n',
        "",
        "Completeness uses 4 fields instead of 5 (R12)",
    ),
    "icp_industry_weight_20": (
        "src/assets/config/icp-rules-v1.0.json",
        '"fields": ["industry"],\n      "weight": 25,',
        '"fields": ["industry"],\n      "weight": 20,',
        "ICP industry weight 20 instead of 25 (R13)",
    ),
    "no_activity_text_changed": (
        "src/app/features/lead-analysis/analysis-page.component.ts",
        "this.activity()?.empty ? 'No activity yet' : null",
        "this.activity()?.empty ? 'Nothing here' : null",
        "Empty activity text is not 'No activity yet' (R15)",
    ),
    "logout_skips_bff": (
        "src/app/core/auth/auth.service.ts",
        "this.authApi.logout().subscribe({ error: () => undefined });",
        "/* QA mutant: logout call removed */",
        "Sign out does not call BFF logout (R4)",
    ),
    "edit_button_added": (
        "src/app/features/lead-detail/lead-detail.component.ts",
        '<span class="owner-label"',
        '<button type="button" class="pc-btn">Edit</button><span class="owner-label"',
        "Write control 'Edit' visible on Lead Details (R9)",
    ),
    "decision_stores_user": (
        "src/app/features/lead-analysis/analysis/next-action-decision.service.ts",
        "      decidedAt: new Date().toISOString(),\n",
        "      decidedAt: new Date().toISOString(),\n      ...({ userName: 'qa-mutant-user' } as object),\n",
        "Decision record stores userName (NFR3, Q-B2)",
    ),
    "company_column_shows_email": (
        "src/app/features/leads/leads.component.ts",
        "<td>{{ blank(lead.company) }}</td>",
        "<td>{{ blank(lead.email) }}</td>",
        "Leads Company column shows email (R5)",
    ),
    "guard_lets_anyone_in": (
        "src/app/core/auth/auth.guard.ts",
        "map((ok) => (ok ? true : router.createUrlTree(['/sign-in']))),",
        "map(() => true),",
        "Route guard does not redirect to sign-in (R3)",
    ),
    "lead_age_off_by_one": (
        "src/app/features/lead-analysis/analysis/snapshot.service.ts",
        "utcCalendarDaysAgo(createdMs)",
        "utcCalendarDaysAgo(createdMs) + 1",
        "Lead age one day too high (R12, Q-B4)",
    ),
    "window_edge_exclusive": (
        "src/app/core/models/utc-calendar.ts",
        "return daysAgo >= 0 && daysAgo <= windowDays;",
        "return daysAgo >= 0 && daysAgo < windowDays;",
        "Day 30 left out of the 30-day window (R14, Q-B4)",
    ),
    "page_size_20": (
        "src/app/features/leads/leads.component.ts",
        "const PAGE_SIZE = 30;",
        "const PAGE_SIZE = 20;",
        "Leads page size 20 instead of 30 (R5)",
    ),
    "username_in_local_storage": (
        "src/app/core/auth/auth.service.ts",
        "        this.sessionSignal.set({\n          organizationId: String(record.organizationId),",
        "        localStorage.setItem('qa-mutant-user', String(record.userName ?? userName));\n"
        "        this.sessionSignal.set({\n          organizationId: String(record.organizationId),",
        "User name written to localStorage (NFR3)",
    ),
}


def _npm() -> str:
    return "npm.cmd" if os.name == "nt" else "npm"


def _run(cmd: list[str], cwd: Path) -> None:
    print("+", " ".join(cmd), f"(in {cwd.relative_to(QA)})", flush=True)
    subprocess.run(cmd, cwd=cwd, check=True)


def _copy(src: Path, dst: Path) -> None:
    """Copy a developer folder, keeping an existing node_modules for speed."""
    dst.mkdir(parents=True, exist_ok=True)
    for item in dst.iterdir():
        if item.name not in ("node_modules", ".angular"):
            shutil.rmtree(item) if item.is_dir() else item.unlink()
    for item in src.iterdir():
        if item.name in SKIP or item.name.startswith(".env"):
            continue
        target = dst / item.name
        if item.is_dir():
            shutil.copytree(item, target, ignore=shutil.ignore_patterns(*SKIP, ".env", ".env.*"))
        else:
            shutil.copy2(item, target)


def _install(dst: Path) -> None:
    lock_copy = dst / "node_modules" / ".qa-lock"
    lock = (dst / "package-lock.json").read_text(encoding="utf-8")
    if lock_copy.exists() and lock_copy.read_text(encoding="utf-8") == lock:
        print("node_modules up to date in", dst.relative_to(QA))
        return
    _run([_npm(), "ci", "--no-audit", "--no-fund"], dst)
    lock_copy.write_text(lock, encoding="utf-8")


def selected_bugs() -> list[str]:
    raw = os.environ.get("MOCK_BUGS", "all").strip()
    if raw in ("", "all"):
        return list(MUTATIONS)
    names = [b.strip() for b in raw.split(",") if b.strip()]
    unknown = [b for b in names if b not in MUTATIONS]
    if unknown:
        raise SystemExit(f"Unknown MOCK_BUGS: {unknown}. Known: {sorted(MUTATIONS)}")
    return names


def apply_mutations(root: Path, bugs: list[str]) -> None:
    for bug in bugs:
        rel, old, new, desc = MUTATIONS[bug]
        path = root / rel
        text = path.read_text(encoding="utf-8")
        if old not in text:
            raise SystemExit(f"Mutation {bug} cannot be applied: text not found in {rel}")
        path.write_text(text.replace(old, new, 1), encoding="utf-8")
        print(f"planted {bug}: {desc}")


def build_spa(name: str, bugs: list[str] | None = None) -> Path:
    dst = WORK / name
    _copy(REPO / "playclay-app", dst)
    if bugs:
        apply_mutations(dst, bugs)
    _install(dst)
    _run([_npm(), "exec", "--", "ng", "build", "--configuration", "production"], dst)
    out = dst / "dist" / "playclay-lead-screens" / "browser"
    if not out.exists():
        out = dst / "dist" / "playclay-lead-screens"
    print("SPA build:", out)
    return out


def prepare_bff() -> Path:
    dst = WORK / "bff"
    _copy(REPO / "capstone-bff", dst)
    _install(dst)
    return dst


def main() -> None:
    what = sys.argv[1] if len(sys.argv) > 1 else "spa"
    if what == "spa":
        build_spa("spa")
    elif what == "bff":
        prepare_bff()
    elif what == "mutant":
        build_spa("spa-mutant", selected_bugs())
    else:
        raise SystemExit("usage: prepare_app.py spa|bff|mutant")


if __name__ == "__main__":
    main()
