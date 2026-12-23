"""Traceability report: requirement/AC -> automated tests, manual cases, last result.

Reads requirements.md, the @tc/@req markers (AST, no import), both CSVs and the
Allure results of every mode under qa/reports/allure-results/<mode>/.

    python tools/traceability.py [--fail-on-gap] [--fail-on-failed] [--modes intercept,integration]

Writes qa/reports/traceability/traceability.md, traceability.csv,
tc-results.csv and summary.md (short form for $GITHUB_STEP_SUMMARY).
"""
from __future__ import annotations

import argparse
import ast
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

AUTOMATION = Path(__file__).resolve().parents[1]
QA = AUTOMATION.parent
REPO = QA.parent
sys.path.insert(0, str(AUTOMATION))
from utils.csv_cases import MOVED_TO_MANUAL, automation_rows, manual_refs, manual_rows, requirement_tokens  # noqa: E402

OUT = QA / "reports" / "traceability"
RESULTS = QA / "reports" / "allure-results"
DEFECTS = QA / "test-cases" / "defect-log.csv"


# ------------------------------------------------------------------ requirements
def requirement_items() -> list[tuple[str, str]]:
    text = (REPO / "requirements.md").read_text(encoding="utf-8")
    items: list[tuple[str, str]] = []
    for m in re.finditer(r"^((?:US-\d+|R\d+|R-AI\d+))\.AC(\d+)", text, re.M):
        items.append((f"{m.group(1)}.AC{m.group(2)}", "AC"))
    for m in re.finditer(r"^\| (NFR\d+) \|", text, re.M):
        items.append((m.group(1), "NFR"))
    for m in re.finditer(r"^\| (R-AI\d) \|", text, re.M):
        items.append((m.group(1), "AI rule"))
    seen, out = set(), []
    for i in items:
        if i[0] not in seen:
            seen.add(i[0])
            out.append(i)
    return out


# ------------------------------------------------------------------ tests (AST)
def _marker(dec: ast.expr) -> tuple[str, list[str], dict] | None:
    if not isinstance(dec, ast.Call):
        return None
    f = dec.func
    if isinstance(f, ast.Attribute) and isinstance(f.value, ast.Attribute) and f.value.attr == "mark":
        args = [a.value for a in dec.args if isinstance(a, ast.Constant)]
        return f.attr, args, {}
    return None


def collect_tests() -> list[dict]:
    tests = []
    for path in sorted((AUTOMATION / "tests").rglob("test_*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        module_marks: list[tuple[str, list[str], dict]] = []
        for node in tree.body:
            if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "pytestmark" for t in node.targets):
                vals = node.value.elts if isinstance(node.value, (ast.List, ast.Tuple)) else [node.value]
                module_marks += [m for m in (_marker(v) for v in vals) if m]
        for node in tree.body:
            if isinstance(node, ast.FunctionDef) and node.name.startswith("test_"):
                marks = module_marks + [m for m in (_marker(d) for d in node.decorator_list) if m]
                tests.append({
                    "name": node.name, "file": str(path.relative_to(AUTOMATION)).replace("\\", "/"),
                    "doc": (ast.get_docstring(node) or "").splitlines()[0] if ast.get_docstring(node) else "",
                    "tc": [a for n, args, _ in marks if n == "tc" for a in args],
                    "req": [a for n, args, _ in marks if n == "req" for a in args],
                    "defects": [a for n, args, _ in marks if n == "defect" for a in args[:1]],
                    "modes": [a for n, args, _ in marks if n == "modes" for a in args],
                })
    return tests


# ------------------------------------------------------------------ results
def _classify(d: dict) -> str:
    st = d.get("status")
    msg = (d.get("statusDetails") or {}).get("message", "") or ""
    if st == "passed":
        return "passed"
    if st == "skipped":
        if msg.startswith("XFAIL") or "XFAIL" in msg[:20]:
            return "xfail"
        if "BLOCKED" in msg:
            return "blocked"
        return "n/a"
    if "XPASS" in msg:
        return "xpass-strict"
    return "failed"


def load_results(modes: list[str] | None) -> dict[str, dict[str, dict]]:
    """{mode: {test_name: {"status", "message"}}} (latest result per test)."""
    out: dict[str, dict[str, dict]] = {}
    if not RESULTS.exists():
        return out
    for mdir in sorted(p for p in RESULTS.iterdir() if p.is_dir()):
        mode = mdir.name
        if mode.startswith("mutant") or (modes and mode not in modes):
            continue
        latest: dict[str, dict] = {}
        for f in mdir.glob("*-result.json"):
            d = json.loads(f.read_text(encoding="utf-8"))
            name = d.get("fullName", "").split("#")[-1].split("[")[0] or d.get("name", "")
            key = name + "|" + ",".join(p.get("value", "") for p in d.get("parameters", []) if p.get("name") != "mode")
            if key not in latest or d.get("stop", 0) > latest[key].get("stop", 0):
                latest[key] = d
        agg: dict[str, dict] = {}
        rank = {"failed": 5, "xpass-strict": 5, "blocked": 3, "xfail": 2, "n/a": 1, "passed": 4}
        for key, d in latest.items():
            name = key.split("|")[0]
            st = _classify(d)
            msg = ((d.get("statusDetails") or {}).get("message", "") or "").strip().splitlines()[0:1]
            prev = agg.get(name)
            if prev is None or rank[st] > rank[prev["status"]]:
                agg[name] = {"status": st, "message": msg[0] if msg else ""}
        out[mode] = agg
    return out


# ------------------------------------------------------------------ build
def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fail-on-gap", action="store_true")
    ap.add_argument("--fail-on-failed", action="store_true")
    ap.add_argument("--modes", default="")
    a = ap.parse_args()
    modes_filter = [m for m in a.modes.split(",") if m] or None

    items = requirement_items()
    tests = collect_tests()
    results = load_results(modes_filter)
    modes = list(results)
    auto = automation_rows()
    manual = manual_rows()
    defects = {}
    if DEFECTS.exists():
        with open(DEFECTS, encoding="utf-8", newline="") as fh:
            defects = {r["ID"]: r for r in csv.DictReader(fh)}

    # AC -> tests / manual
    by_req: dict[str, list[dict]] = defaultdict(list)
    for t in tests:
        for r in t["req"]:
            by_req[r].append(t)
    man_by_req: dict[str, list[str]] = defaultdict(list)
    stories_by_manual: dict[str, list[str]] = {}
    for mid, row in manual.items():
        toks = requirement_tokens(row["Requirement"])
        stories_by_manual[mid] = re.findall(r"US-\d+", row.get("User Story", ""))
        for tok in toks:
            man_by_req[tok].append(mid)
    for tc in MOVED_TO_MANUAL:
        for tok in requirement_tokens(auto[tc]["Requirement"]):
            man_by_req[tok].append(f"{tc} (moved)")

    def manual_for(item: str) -> list[str]:
        out = list(man_by_req.get(item, []))
        if ".AC" in item:
            parent = item.split(".")[0]
            out += [f"{m} (R-level)" for m in man_by_req.get(parent, [])]
            if parent.startswith("US-"):
                out += [f"{m} (story)" for m, st in stories_by_manual.items() if parent in st]
        return sorted(set(out))

    def result_of(test: dict) -> dict[str, str]:
        return {m: results.get(m, {}).get(test["name"], {}).get("status", "not run") for m in modes}

    rows, gaps = [], []
    for item, kind in items:
        ts = by_req.get(item, [])
        mans = manual_for(item)
        statuses = defaultdict(int)
        for t in ts:
            for m, st in result_of(t).items():
                statuses[st] += 1
        if ts and statuses.get("passed"):
            state = "covered (automated)"
        elif ts and statuses.get("xfail"):
            state = "covered (known defect)"
        elif ts and statuses.get("blocked") and not mans:
            state = "BLOCKED"
        elif ts or mans:
            state = "covered (manual)" if not ts else "covered (automated, not passing in run)"
        else:
            state = "NOT COVERED"
            gaps.append(item)
        rows.append({"item": item, "kind": kind, "state": state,
                     "automated": "; ".join(sorted({t["name"] for t in ts})),
                     "manual": "; ".join(mans),
                     "results": ", ".join(f"{k}={v}" for k, v in sorted(statuses.items()))})

    # CSV TC -> test -> result
    tc_rows, tc_gaps = [], []
    by_tc = defaultdict(list)
    for t in tests:
        for tc in t["tc"]:
            by_tc[tc].append(t)
    for tc, row in auto.items():
        ts = by_tc.get(tc, [])
        if tc in MOVED_TO_MANUAL:
            mrefs = [m for m, r in manual.items() if tc in manual_refs(r)]
            tc_rows.append({"tc": tc, "title": row["Test Scenario"], "requirement": row["Requirement"],
                            "test": "(moved to manual)", "manual": "; ".join(mrefs) or "manual list",
                            **{m: "manual" for m in modes}, "note": MOVED_TO_MANUAL[tc]})
            continue
        if not ts:
            tc_gaps.append(tc)
        tc_rows.append({"tc": tc, "title": row["Test Scenario"], "requirement": row["Requirement"],
                        "test": "; ".join(f"{t['file']}::{t['name']}" for t in ts) or "NO TEST",
                        "manual": "; ".join(m for m, r in manual.items() if tc in manual_refs(r)),
                        **{m: (result_of(ts[0])[m] if ts else "-") for m in modes},
                        "note": "; ".join(f"{d} ({defects.get(d, {}).get('Status', '?')})" for t in ts for d in t["defects"])})

    failed = [(m, n, r["message"]) for m, res in results.items() for n, r in res.items()
              if r["status"] in ("failed", "xpass-strict")]
    blocked = sorted({(n, r["message"]) for res in results.values() for n, r in res.items() if r["status"] == "blocked"})

    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / "traceability.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=["item", "kind", "state", "automated", "manual", "results"])
        w.writeheader()
        w.writerows(rows)
    with open(OUT / "tc-results.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=["tc", "title", "requirement", "test", "manual", *modes, "note"])
        w.writeheader()
        w.writerows(tc_rows)

    n_items = len(rows)
    n_cov = sum(1 for r in rows if r["state"] != "NOT COVERED" and r["state"] != "BLOCKED")
    n_blocked = sum(1 for r in rows if r["state"] == "BLOCKED")
    totals = {m: defaultdict(int) for m in modes}
    for m, res in results.items():
        for r in res.values():
            totals[m][r["status"]] += 1
    open_defects = [d for d in defects.values() if d.get("Status", "").lower() == "open"]

    summary = ["## QA traceability summary", "",
               f"Requirements/ACs: **{n_items}** · covered: **{n_cov}** · BLOCKED only: **{n_blocked}** · "
               f"not covered: **{len(gaps)}**",
               f"Automation CSV rows: **{len(auto)}** · automated: **{len(auto) - len(MOVED_TO_MANUAL) - len(tc_gaps)}** "
               f"· moved to manual: **{len(MOVED_TO_MANUAL)}** · without a test: **{len(tc_gaps)}**",
               f"Manual CSV rows: **{len(manual)}** · open defects: **{len(open_defects)}**", "",
               "| Mode | passed | known defect (xfail) | BLOCKED | n/a | failed |", "|---|---|---|---|---|---|"]
    for m in modes:
        t = totals[m]
        summary.append(f"| {m} | {t['passed']} | {t['xfail']} | {t['blocked']} | {t['n/a']} | "
                       f"{t['failed'] + t['xpass-strict']} |")
    if gaps:
        summary += ["", "**Not covered:** " + ", ".join(gaps)]
    if failed:
        summary += ["", "**Failed:**"] + [f"- {m}: {n} — {msg[:160]}" for m, n, msg in failed]
    if blocked:
        summary += ["", "<details><summary>BLOCKED tests</summary>", ""] + \
                   [f"- {n}: {msg[:200]}" for n, msg in blocked] + ["", "</details>"]
    (OUT / "summary.md").write_text("\n".join(summary) + "\n", encoding="utf-8")

    md = ["# Traceability report", "", *summary[2:6], "",
          "## Requirement / AC coverage", "", "| Item | Kind | State | Automated tests | Manual cases | Results |",
          "|---|---|---|---|---|---|"]
    md += [f"| {r['item']} | {r['kind']} | {r['state']} | {r['automated'] or '-'} | {r['manual'] or '-'} | "
           f"{r['results'] or '-'} |" for r in rows]
    md += ["", "## Automation CSV Test Case ID -> test -> result", "",
           "| TC | Title | Requirement | Test | Manual twin | " + " | ".join(modes) + " | Note |",
           "|---|---|---|---|---|" + "---|" * len(modes) + "---|"]
    md += [f"| {r['tc']} | {r['title']} | {r['requirement']} | {r['test']} | {r['manual'] or '-'} | "
           + " | ".join(r.get(m, '-') for m in modes) + f" | {r['note'] or ''} |" for r in tc_rows]
    md += ["", "## Open defects", "", "| ID | Title | TC | Requirement | Owner |", "|---|---|---|---|---|"]
    md += [f"| {d['ID']} | {d['Title']} | {d['TC']} | {d['Requirement']} | {d['Owner']} |" for d in open_defects]
    (OUT / "traceability.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(summary))

    code = 0
    if a.fail_on_gap and (gaps or tc_gaps):
        print(f"FAIL: not covered {gaps} / CSV rows without test {tc_gaps}")
        code = 1
    if a.fail_on_failed and failed:
        print(f"FAIL: {len(failed)} failed tests")
        code = 1
    return code


if __name__ == "__main__":
    sys.exit(main())
