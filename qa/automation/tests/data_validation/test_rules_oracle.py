"""Rules oracle on real records: for the first N leads the BFF returns (any mode),
compare Snapshot, Fit and Activity on screen with QA's oracle computed from the
same raw JSON the browser received."""
from __future__ import annotations

import json

import pytest

from utils import rules_oracle as oracle
from utils.data_loader import utcnow
from utils.text import percent


@pytest.mark.req("R12.AC1", "R12.AC2", "R13.AC1", "R13.AC2", "R14.AC1")
def test_rules_oracle_first_records(signed_in, settings):
    """Screen values equal the QA oracle for the first N leads"""
    page = signed_in.page
    signed_in.leads.wait_loaded()
    listing = signed_in.bff_get(f"/v1/leads?offset=0&limit={settings.oracle_records}")
    assert listing["status"] == 200, listing["status"]
    leads = (listing["body"].get("records") or [])[: settings.oracle_records]
    if not leads:
        pytest.skip("No lead records returned")
    checked = []
    for lead in leads:
        lid = lead.get("_id")
        act_resp = signed_in.bff_get(f"/v1/activity?leadId={lid}&offset=0&limit=100")
        acts = (act_resp["body"] or {}).get("records") or [] if act_resp["status"] == 200 else []
        signed_in.analysis.open_lead(lid).wait_loaded()
        now = utcnow()
        a = signed_in.analysis
        snap = a.snapshot()
        comp = oracle.completeness(lead)
        assert percent(snap["_badge"]) == comp.percent, f"{lid}: completeness {comp.percent}% vs {snap['_badge']}"
        f = oracle.fit(lead)
        shown = {r.label: r.result for r in a.fit_rows()}
        for c in f.criteria:
            if c.result == "Unlisted":
                continue  # O-3: undefined in R13
            assert shown.get(c.label) == c.result, f"{lid}: {c.label} {c.result} vs {shown.get(c.label)}"
        if f.score is not None:
            assert percent(a.fit_score_text()) == f.score, f"{lid}: fit {f.score} vs {a.fit_score_text()}"
        trends = a.trends()
        counts = oracle.activity_counts(acts, now)
        for ch, by_w in counts.items():
            if ch in trends:
                assert trends[ch].d30 == by_w[30], f"{lid}: {ch} 30d {by_w[30]} vs {trends[ch].d30}"
        checked.append(lid)
    print("oracle checked:", json.dumps(checked))
    assert checked
