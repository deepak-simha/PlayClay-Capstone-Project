"""Prove the suite catches bugs: plant each bug (MOCK_BUGS) and check a test fails.

SPA bugs are text edits in a QA copy of the app (tools/prepare_app.py MUTATIONS);
the developers' code is not touched. Backend bugs are switched on in the
intercept backend (QA_BACKEND_BUGS). The detector tests must pass on the
clean build (normal intercept run) and fail on the planted build.

    MOCK_BUGS=all python tools/mutation_check.py
Report: qa/reports/mutation/mutation-report.md (exit 1 if a bug is not caught)
"""
from __future__ import annotations

import os
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

AUTOMATION = Path(__file__).resolve().parents[1]
QA = AUTOMATION.parent
REPORTS = QA / "reports"
sys.path.insert(0, str(AUTOMATION / "tools"))
from prepare_app import MUTATIONS, WORK, build_spa, selected_bugs  # noqa: E402

T = "tests/ui/"
DETECTORS: dict[str, list[str]] = {
    "completeness_drops_rating": [T + "test_snapshot.py::test_tc_046_lead_with_missing_completeness_fields"],
    "icp_industry_weight_20": [T + "test_fit.py::test_tc_053_partial_icp_match_73_5"],
    "no_activity_text_changed": [T + "test_activity.py::test_tc_064_no_activity_at_all"],
    "logout_skips_bff": [T + "test_authentication.py::test_tc_014_user_signs_out_successfully"],
    "edit_button_added": [T + "test_lead_details.py::test_lead_details_read_only_with_analyse_button"],
    "decision_stores_user": [T + "test_next_best_action.py::test_tc_089_accept_next_best_action"],
    "company_column_shows_email": [T + "test_leads.py::test_tc_017_display_leads_list_with_all_fields"],
    "guard_lets_anyone_in": [T + "test_authentication.py::test_tc_012_direct_url_to_lead_details_with_no_session",
                             T + "test_authentication.py::test_tc_013_direct_url_to_lead_analysis_with_no_session"],
    "lead_age_off_by_one": [T + "test_snapshot.py::test_tc_048_lead_age_calculation_45_days"],
    "window_edge_exclusive": [T + "test_activity.py::test_activity_window_edge_day_30"],
    "page_size_20": [T + "test_leads.py::test_tc_026_large_lead_list"],
    "username_in_local_storage": [T + "test_authentication.py::test_tc_016_credentials_not_stored_in_browser"],
}
BACKEND_BUGS: dict[str, tuple[str, list[str]]] = {
    "token_in_login": ("BFF login response contains cognitoToken (NFR3, US-14.AC3)",
                       [T + "test_authentication.py::test_tc_001_valid_user_signs_in"]),
}


def _run(tag: str, tests: list[str], spa_dir: Path | None, env_extra: dict) -> dict[str, str]:
    env = dict(os.environ, **env_extra)
    cmd = [sys.executable, str(AUTOMATION / "tools" / "run_suite.py"), "--mode", "intercept", "--tag", tag]
    if spa_dir:
        cmd += ["--spa-dir", str(spa_dir)]
    cmd += ["--", "-q", "-p", "no:randomly", *tests]
    subprocess.call(cmd, cwd=AUTOMATION, env=env)
    out: dict[str, str] = {}
    junit = REPORTS / f"junit-{tag}.xml"
    for case in ET.parse(junit).iter("testcase"):
        name = case.get("name", "").split("[")[0]
        failed = case.find("failure") is not None or case.find("error") is not None
        out[name] = "failed" if failed else ("skipped" if case.find("skipped") is not None else "passed")
    return out


def main() -> int:
    bugs = selected_bugs()
    separate = "--separate" in sys.argv or os.environ.get("MUTATION_SEPARATE") == "1"
    res: dict[str, str] = {}
    if separate:  # one build per bug: a failure can only come from that bug
        per_bug: dict[str, dict[str, str]] = {}
        for b in bugs:
            spa = build_spa("spa-mutant", [b])
            per_bug[b] = _run(f"mutant-{b}", DETECTORS[b], spa, {})
    else:
        spa = build_spa("spa-mutant", bugs)
        res = _run("mutant", sorted({t for b in bugs for t in DETECTORS[b]}), spa, {})
        per_bug = {b: res for b in bugs}
    rows, missed = [], []
    for b in bugs:
        res = per_bug[b]
        hits = [t.split("::")[-1] for t in DETECTORS[b] if res.get(t.split("::")[-1]) == "failed"]
        rows.append((b, MUTATIONS[b][3], ", ".join(DETECTORS[b][i].split("::")[-1] for i in range(len(DETECTORS[b]))),
                     "CAUGHT" if hits else "MISSED"))
        if not hits:
            missed.append(b)
    for b, (desc, dets) in BACKEND_BUGS.items():
        r = _run(f"mutant-{b}", dets, None, {"QA_BACKEND_BUGS": b})
        hit = any(r.get(t.split("::")[-1]) == "failed" for t in dets)
        rows.append((b, desc, ", ".join(t.split("::")[-1] for t in dets), "CAUGHT" if hit else "MISSED"))
        if not hit:
            missed.append(b)
    out = REPORTS / "mutation"
    out.mkdir(parents=True, exist_ok=True)
    lines = ["# Planted-bug check (MOCK_BUGS)", "", f"Build: {'one build per bug' if separate else 'all bugs in one build'}", "",
             f"Planted: {len(rows)}, caught: {len(rows) - len(missed)}, missed: {len(missed)}", "",
             "| Bug | What it breaks | Detector test(s) | Result |", "|---|---|---|---|"]
    lines += [f"| {b} | {d} | {t} | {r} |" for b, d, t, r in rows]
    (out / "mutation-report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 1 if missed else 0


if __name__ == "__main__":
    sys.exit(main())
