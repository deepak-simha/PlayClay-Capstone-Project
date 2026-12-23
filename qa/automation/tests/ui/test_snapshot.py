"""Snapshot section: automation CSV rows TC-045..051, 114."""
from __future__ import annotations

import pytest

from tests.helpers import block_ai_routes, direct_ai_hosts, open_analysis
from utils import csv_cases
from utils import rules_oracle as oracle
from utils.data_loader import utcnow
from utils.text import first_int, has, percent


def _snap(app, backend, scenario):
    lead, acts = open_analysis(app, backend, scenario)
    return lead, app.analysis.snapshot()


@pytest.mark.tc("TC-045")
@pytest.mark.req("R12.AC1")
def test_tc_045_complete_lead_data_snapshot(signed_in, backend):
    """Complete lead data - Snapshot"""
    exp = csv_cases.expected("TC-045")
    lead, s = _snap(signed_in, backend, "complete")
    comp = oracle.completeness(lead)
    assert comp.percent == 100
    assert percent(s["_badge"]) == 100, f"Data completeness: 100%. {exp} | shown: {s['_badge']}"
    assert s.get("Status") == lead["lead_status"], exp
    assert s.get("Source") == lead["enquiry_source"], exp
    assert s.get("Owner") == oracle.owner_name(lead), exp
    assert "Lead age" in s, exp
    assert not s["_missing"], f"No missing fields listed. {exp} | {s['_missing']}"


@pytest.mark.tc("TC-046")
@pytest.mark.req("R12.AC2")
def test_tc_046_lead_with_missing_completeness_fields(signed_in, backend):
    """Lead with missing completeness fields"""
    exp = csv_cases.expected("TC-046")
    lead, s = _snap(signed_in, backend, "missing_email_rating")
    comp = oracle.completeness(lead)
    assert comp.percent == 60 and comp.missing == ["Email", "Rating"]
    assert percent(s["_badge"]) == comp.percent, f"Data completeness: 60% (3/5). {exp} | shown: {s['_badge']}"
    for f in comp.missing:
        assert has(s["_missing"], f), f"Missing field '{f}' named. {exp} | shown: {s['_missing']}"
    assert s.get("Status") == lead["lead_status"], f"Other snapshot data displayed. {exp}"


@pytest.mark.tc("TC-047")
@pytest.mark.req("R12.AC3")
def test_tc_047_lead_with_no_owner(signed_in, backend):
    """Lead with no owner"""
    exp = csv_cases.expected("TC-047")
    _, s = _snap(signed_in, backend, "no_owner_stalled")
    assert s.get("Owner") in ("Not available", "Missing"), f"Expected: {exp} | shown: {s.get('Owner')}"


def _age(app, backend, scenario, tc, allowed):
    exp = csv_cases.expected(tc)
    lead, s = _snap(app, backend, scenario)
    expected_days = oracle.lead_age_days(lead, utcnow())
    shown = s.get("Lead age", "")
    assert shown in allowed(expected_days), f"Expected: {exp} | oracle {expected_days} days | shown: '{shown}'"


@pytest.mark.tc("TC-048")
@pytest.mark.req("R12.AC1")
def test_tc_048_lead_age_calculation_45_days(signed_in, backend):
    """Lead age calculation - 45 days"""
    _age(signed_in, backend, "age_45", "TC-048", lambda d: {"45 days"} if d == 45 else {f"{d} days"})


@pytest.mark.tc("TC-049")
@pytest.mark.req("R12.AC1")
def test_tc_049_newly_created_lead_today(signed_in, backend):
    """Newly created lead - today"""
    _age(signed_in, backend, "age_0", "TC-049", lambda d: {"0 days", "Today"})


@pytest.mark.tc("TC-050")
@pytest.mark.req("R12.AC1")
def test_tc_050_very_old_lead_5_years(signed_in, backend):
    """Very old lead - 5 years"""
    _age(signed_in, backend, "age_1825", "TC-050", lambda d: {"1825 days", "5 years"})


def _snapshot_values(app):
    s = app.analysis.snapshot()
    return {k: v for k, v in s.items() if k != "_ok"}


@pytest.mark.tc("TC-051")
@pytest.mark.req("R12.AC1", "NFR10", "R-AI4")
def test_tc_051_snapshot_computed_without_ai(signed_in, backend, network, context):
    """Snapshot computed without AI"""
    exp = csv_cases.expected("TC-051")
    lead, _ = open_analysis(signed_in, backend, "complete")
    first = _snapshot_values(signed_in)
    signed_in.page.evaluate("localStorage.clear()")
    blocked = block_ai_routes(context)
    signed_in.base.reload()
    signed_in.analysis.wait_loaded()
    second = _snapshot_values(signed_in)
    assert blocked, "AI routes were exercised and blocked"
    assert first == second, f"Same result on repeated loads, also with AI unreachable. {exp} | {first} vs {second}"
    assert not direct_ai_hosts(network), f"No Bedrock calls. {exp}"


@pytest.mark.tc("TC-114")
@pytest.mark.req("NFR10", "R12.AC1")
def test_tc_114_snapshot_deterministic(signed_in, backend):
    """Snapshot deterministic"""
    exp = csv_cases.expected("TC-114")
    open_analysis(signed_in, backend, "complete")
    runs = [_snapshot_values(signed_in)]
    for _ in range(2):
        signed_in.page.evaluate("localStorage.clear()")
        signed_in.base.reload()
        signed_in.analysis.wait_loaded()
        runs.append(_snapshot_values(signed_in))
    assert all(r == runs[0] for r in runs), f"{exp} | {runs}"
    assert first_int(runs[0].get("Lead age")) is not None
