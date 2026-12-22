"""Risks and gaps: automation CSV rows TC-078..086, 150, 151.

Each test checks two things: (1) the SPA sends the AI route the data a model
needs for the rule (oracle on the request body), and (2) the page renders the
BFF answer. Real model decisions are BLOCKED until Bedrock is available.
"""
from __future__ import annotations

import pytest

from tests.helpers import ai_request_body, direct_ai_hosts, open_analysis, unknown_source_chips
from utils import csv_cases
from utils import rules_oracle as oracle
from utils.blocked import need_ai
from utils.data_loader import utcnow
from utils.text import has


def _risks(app, backend, network, scenario):
    lead, acts = open_analysis(app, backend, scenario)
    return lead, acts, ai_request_body(network, "risks"), app.analysis.risks()


@pytest.mark.tc("TC-078")
@pytest.mark.req("R17.AC1")
def test_tc_078_multiple_risks_present(signed_in, backend, network):
    """Multiple risks present"""
    exp = csv_cases.expected("TC-078")
    need_ai(backend)
    lead, acts, sent, risks = _risks(signed_in, backend, network, "no_owner_stalled")
    assert not oracle.owner_name(lead) and oracle.is_stalled(acts, utcnow()) is True
    assert oracle.is_stalled(sent.get("activities") or [], utcnow()) is True, \
        f"Activities sent to the AI show the 7-day stall. {exp}"
    assert any(has(r, "owner") for r in risks), f"'No owner' risk listed. {exp} | {risks}"
    assert any(has(r, "stalled") for r in risks), f"'Stalled engagement' risk listed. {exp} | {risks}"


@pytest.mark.tc("TC-079")
@pytest.mark.req("R17.AC2")
def test_tc_079_no_risks_found(signed_in, backend, network):
    """No risks found"""
    exp = csv_cases.expected("TC-079")
    need_ai(backend)
    lead, acts, _, risks = _risks(signed_in, backend, network, "clean")
    assert oracle.is_stalled(acts, utcnow()) is False and oracle.owner_name(lead)
    assert risks == [], f"{exp} | {risks}"
    assert has(signed_in.analysis.section_text("Risks and gaps"), "No risks or gaps were found"), exp


@pytest.mark.tc("TC-080")
@pytest.mark.req("R17.AC3")
def test_tc_080_no_activity_ever(signed_in, backend, network):
    """No activity ever"""
    exp = csv_cases.expected("TC-080")
    need_ai(backend)
    _, acts, sent, risks = _risks(signed_in, backend, network, "no_activity")
    assert acts == [] and sent.get("activities") == [], f"AI receives an empty activity list. {exp}"
    text = " ".join(risks)
    assert not has(text, "stalled engagement"), f"Stall not presented as confirmed fact. {exp} | {risks}"


def _stall(app, backend, network, scenario, tc, expected_stalled):
    exp = csv_cases.expected(tc)
    need_ai(backend)
    _, acts, sent, risks = _risks(app, backend, network, scenario)
    days = oracle.days_since_last_activity(sent.get("activities") or [], utcnow())
    assert (days >= oracle.CONFIG["risks"]["stalled_days"]) is expected_stalled, \
        f"Data sent to AI shows {days} days since last activity. {exp}"
    shown = any(has(r, "stalled") for r in risks)
    assert shown is expected_stalled, f"Expected: {exp} | risks: {risks}"


@pytest.mark.tc("TC-081")
@pytest.mark.req("R17.AC1")
def test_tc_081_stalled_at_7_day_boundary(signed_in, backend, network):
    """Stalled at 7-day boundary"""
    _stall(signed_in, backend, network, "stalled_7", "TC-081", True)


@pytest.mark.tc("TC-082")
@pytest.mark.req("R17.AC1")
def test_tc_082_activity_on_day_6(signed_in, backend, network):
    """Activity on day 6"""
    _stall(signed_in, backend, network, "recent_6", "TC-082", False)


@pytest.mark.tc("TC-083")
@pytest.mark.req("R17.AC1")
@pytest.mark.defect("DEF-012")
def test_tc_083_missing_critical_data(signed_in, backend, network):
    """Missing critical data"""
    exp = csv_cases.expected("TC-083")
    need_ai(backend)
    lead, _, sent, risks = _risks(signed_in, backend, network, "missing_critical")
    hints = (sent.get("options") or {}).get("computedHints") or {}
    assert {"Email", "Phone"} <= set(hints.get("missingFields") or []), \
        f"Missing-field facts (names only) sent to the risks route (DEF-012). {exp} | {hints}"
    missing = oracle.missing_contact_fields(lead)
    assert missing == ["Email", "Phone", "Company", "Title"]
    text = " ".join(risks)
    for f in missing:
        assert has(text, f), f"'Missing data' risk lists {f}. {exp} | {risks}"


def _duplicate(app, backend, network, dataset, tc):
    exp = csv_cases.expected(tc)
    need_ai(backend)
    lead, _, sent, risks = _risks(app, backend, network, "dup_x")
    dups = oracle.duplicates_of(lead, dataset.org_leads())
    assert dups == [backend.lead_id("dup_y")], "Oracle: lead Y is a duplicate by normalised email + phone"
    hints = (sent.get("options") or {}).get("computedHints") or {}
    evidence = str(hints)
    assert hints.get("possibleDuplicate") is True and backend.lead_id("dup_y") in (hints.get("matchedLeadIds") or []), \
        f"The SPA must pass the computed duplicate match to the risks route (design 5.2). {exp} | options: {evidence}"
    assert any(has(r, "duplicate") for r in risks), f"'Possible duplicate' risk listed. {exp} | {risks}"


@pytest.mark.tc("TC-084")
@pytest.mark.req("R17.AC4")
@pytest.mark.defect("DEF-007")
def test_tc_084_duplicate_detection_email_phone_heuristic(signed_in, backend, network, dataset):
    """Duplicate detection - email+phone heuristic"""
    _duplicate(signed_in, backend, network, dataset, "TC-084")


@pytest.mark.tc("TC-150")
@pytest.mark.req("R17.AC4")
@pytest.mark.defect("DEF-007")
def test_tc_150_duplicate_detection_normalized_match(signed_in, backend, network, dataset):
    """Duplicate detection via email+phone heuristic - normalized match"""
    _duplicate(signed_in, backend, network, dataset, "TC-150")


@pytest.mark.req("R17.AC4")
@pytest.mark.defect("DEF-017")
def test_duplicate_found_beyond_first_page(signed_in, backend, network, dataset):
    """A duplicate whose twin is not on the first page of leads is still found (R17.AC4: any org lead)"""
    need_ai(backend)
    lead, _, sent, risks = _risks(signed_in, backend, network, "dup_far_x")
    assert oracle.duplicates_of(lead, dataset.org_leads()) == [backend.lead_id("dup_far_y")]
    hints = (sent.get("options") or {}).get("computedHints") or {}
    assert backend.lead_id("dup_far_y") in (hints.get("matchedLeadIds") or []), \
        f"Lead Y (last lead of the org) must be matched | computedHints: {hints}"
    assert any(has(r, "duplicate") for r in risks), risks


@pytest.mark.tc("TC-151")
@pytest.mark.req("R17.AC5")
def test_tc_151_no_duplicate_check_when_email_or_phone_missing(signed_in, backend, network, dataset):
    """No duplicate check when email or phone missing"""
    exp = csv_cases.expected("TC-151")
    need_ai(backend)
    lead, _, _, risks = _risks(signed_in, backend, network, "dup_missing_email")
    assert oracle.duplicates_of(lead, dataset.org_leads()) is None, "Oracle: heuristic not applicable"
    assert not any(has(r, "duplicate") for r in risks), f"No false duplicate detection. {exp} | {risks}"


@pytest.mark.tc("TC-085")
@pytest.mark.req("R-AI1", "R17.AC1")
@pytest.mark.defect("DEF-006")
def test_tc_085_all_risks_grounded(signed_in, backend, network):
    """All risks grounded"""
    exp = csv_cases.expected("TC-085")
    need_ai(backend)
    open_analysis(signed_in, backend, "no_owner_stalled")
    rows = signed_in.analysis.section("Risks and gaps").locator("li.risk-row")
    assert rows.count() > 0, exp
    sent = ai_request_body(network, "risks")
    for i in range(rows.count()):
        chips = [c.strip() for c in rows.nth(i).locator(".chip").all_text_contents()]
        assert chips, f"Each risk linked to source data. {exp}"
        bad = unknown_source_chips(chips, sent)
        assert not bad, f"Risk chips must name a source field (DEF-006). {exp} | {bad}"


@pytest.mark.tc("TC-086")
@pytest.mark.req("R-AI4", "R-AI6", "R23.AC1")
def test_tc_086_ai_used_for_risks_section(signed_in, backend, network):
    """AI used for Risks section"""
    exp = csv_cases.expected("TC-086")
    open_analysis(signed_in, backend, "complete")
    assert network.to("/v1/analysis/risks", "POST"), f"BFF POST /v1/analysis/risks called. {exp}"
    assert not direct_ai_hosts(network), f"No browser->Bedrock calls. {exp}"
