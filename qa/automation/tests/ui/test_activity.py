"""Activity section: automation CSV rows TC-061..069, 116, 117. Oracle: rules_oracle.activity_counts."""
from __future__ import annotations

import time

import pytest

from tests.helpers import block_ai_routes, direct_ai_hosts, open_analysis
from utils import csv_cases
from utils import rules_oracle as oracle
from utils.data_loader import utcnow

CHANNELS = ["Emails", "Calls", "Meetings", "Notes"]


def _trends(app, backend, scenario):
    lead, acts = open_analysis(app, backend, scenario)
    return lead, acts, app.analysis.trends()


def _assert_30_day(trends, acts, exp):
    """All three windows (cumulative, UTC calendar days: Q-B1, Q-B4)."""
    want = oracle.activity_counts(acts, utcnow())
    for ch in CHANNELS:
        assert ch in trends, f"Trend row for {ch}. {exp}"
        shown = (trends[ch].d30, trends[ch].d60, trends[ch].d90)
        expect = (want[ch][30], want[ch][60], want[ch][90])
        assert shown == expect, f"{ch} 30/60/90 expected {expect}, shown {shown}. {exp}"
    return want


@pytest.mark.tc("TC-061")
@pytest.mark.req("R14.AC1")
@pytest.mark.defect("DEF-008")
def test_tc_061_full_activity_data(signed_in, backend):
    """Full activity data"""
    exp = csv_cases.expected("TC-061")
    _, acts, trends = _trends(signed_in, backend, "complete")
    _assert_30_day(trends, acts, exp)
    timeline = signed_in.analysis.activity_timeline()
    assert len([t for t in timeline if "Lead created" not in t]) >= len(acts), \
        f"Timeline lists all {len(acts)} activities. {exp} | shown {len(timeline)}"


def _activity_fault(app, backend, tc, **fault):
    exp = csv_cases.expected(tc)
    backend.fault("activity", **fault)
    open_analysis(app, backend, "complete")
    a = app.analysis
    assert a.section_error("Activity"), f"Activity section shows error message. {exp}"
    assert a.trends() == {}, f"No activity numbers displayed. {exp}"
    return a, exp


@pytest.mark.tc("TC-062")
@pytest.mark.req("R14.AC2", "R21.AC2")
def test_tc_062_activities_api_failure(signed_in, backend):
    """Activities API failure"""
    a, exp = _activity_fault(signed_in, backend, "TC-062", kind="business", statusCode=1500,
                             statusDescription="Activity service failed")
    assert a.fit_rows() and a.snapshot().get("Status"), f"Other sections not affected (R21). {exp}"


@pytest.mark.tc("TC-063")
@pytest.mark.req("R14.AC2", "NFR6")
@pytest.mark.defect("DEF-004")
def test_tc_063_activities_api_timeout(signed_in, backend, settings):
    """Activities API timeout"""
    exp = csv_cases.expected("TC-063")
    backend.fault("activity", "hang")
    lead, _ = backend.raw("complete")
    signed_in.analysis.open_lead(lead["_id"])
    deadline = time.time() + settings.timeout_wait_s
    while time.time() < deadline and not signed_in.analysis.section_error("Activity"):
        signed_in.page.wait_for_timeout(500)
    shown = signed_in.analysis.section_error("Activity")
    assert shown == oracle.CONFIG["upstream_timeout_seconds"]["message"], f"Expected: {exp} | shown: {shown}"
    assert signed_in.analysis.trends() == {}, exp


@pytest.mark.tc("TC-064")
@pytest.mark.req("R15.AC1")
def test_tc_064_no_activity_at_all(signed_in, backend):
    """No activity at all"""
    exp = csv_cases.expected("TC-064")
    _, acts, trends = _trends(signed_in, backend, "no_activity")
    assert acts == []
    assert signed_in.analysis.section_empty("Activity") == "No activity yet", \
        f"Expected: {exp} | shown: {signed_in.analysis.section_text('Activity')}"
    assert trends == {}, f"No activity counts shown. {exp}"


@pytest.mark.tc("TC-065")
@pytest.mark.req("R15.AC2")
def test_tc_065_partial_channel_activity(signed_in, backend):
    """Partial channel activity"""
    exp = csv_cases.expected("TC-065")
    _, acts, trends = _trends(signed_in, backend, "partial_channels")
    _assert_30_day(trends, acts, exp)
    assert trends["Emails"].d30 > 0 and trends["Calls"].d30 > 0, exp
    for ch in ("Meetings", "Notes"):
        assert (trends[ch].d30, trends[ch].d60, trends[ch].d90) == (0, 0, 0), f"{ch} shows 0. {exp}"
    assert "No activity yet" not in signed_in.analysis.section_text("Activity"), exp


@pytest.mark.tc("TC-066")
@pytest.mark.req("R14.AC1")
@pytest.mark.defect("DEF-009")
def test_tc_066_activity_only_in_30_day_window(signed_in, backend):
    """Activity only in 30-day window"""
    exp = csv_cases.expected("TC-066")
    _, acts, trends = _trends(signed_in, backend, "recent_only")
    _assert_30_day(trends, acts, exp)
    e = trends["Emails"]
    assert (e.d30, e.d60, e.d90) == (5, 5, 5), f"Expected: {exp} | shown {e.d30}/{e.d60}/{e.d90}"


@pytest.mark.tc("TC-067")
@pytest.mark.req("R14.AC1")
def test_tc_067_activity_boundary_at_30_days(signed_in, backend):
    """Activity boundary at 30 days"""
    exp = csv_cases.expected("TC-067")
    _, acts, trends = _trends(signed_in, backend, "boundary_30")
    assert trends["Emails"].d30 == 1, f"Day 29 activity in 30-day count. {exp}"
    assert trends["Calls"].d30 == 0, f"Day 31 activity NOT in 30-day count. {exp}"
    assert trends["Calls"].d60 == 1, f"Day 31 activity in 60-day count. {exp}"


@pytest.mark.req("R14.AC1")
def test_activity_window_edge_day_30(signed_in, backend):
    """An activity exactly 30 UTC calendar days ago is inside the 30-day window (Q-B4)"""
    _, acts, trends = _trends(signed_in, backend, "boundary_30_edge")
    assert trends["Emails"].d30 == 1, "Day-30 email counted in the 30-day window"
    assert trends["Calls"].d30 == 0 and trends["Calls"].d60 == 1, "Day-31 call only from the 60-day window"


@pytest.mark.tc("TC-068")
@pytest.mark.req("R14.AC1", "NFR10", "R-AI4")
def test_tc_068_activity_computed_without_ai(signed_in, backend, network, context):
    """Activity computed without AI"""
    exp = csv_cases.expected("TC-068")
    blocked_calls = block_ai_routes(context)
    _, acts, trends = _trends(signed_in, backend, "complete")
    assert blocked_calls
    _assert_30_day(trends, acts, exp)
    assert not direct_ai_hosts(network), exp


@pytest.mark.perf
@pytest.mark.tc("TC-069")
@pytest.mark.req("R14.AC1", "NFR1")
@pytest.mark.defect("DEF-015")
def test_tc_069_very_high_activity_volume(signed_in, backend):
    """Very high activity volume"""
    exp = csv_cases.expected("TC-069")
    lead, acts = backend.raw("high_volume")
    start = time.perf_counter()
    signed_in.analysis.open_lead(lead["_id"]).wait_loaded()
    cold = time.perf_counter() - start
    trends = signed_in.analysis.trends()
    want = _assert_30_day(trends, acts, exp)
    assert sum(t.d90 for t in trends.values()) >= sum(want[ch][30] for ch in CHANNELS), exp
    # NFR1 (referenced by the CSV) is the cached-analysis load; the first, uncached load is reported only.
    start = time.perf_counter()
    signed_in.base.reload()
    signed_in.analysis.wait_loaded()
    warm = time.perf_counter() - start
    print(f"TC-069 load times: uncached {cold:.2f}s, cached {warm:.2f}s")
    limit = oracle.CONFIG["nfr1_p95_seconds"]["value"]
    assert warm <= limit, f"Performance acceptable (<{limit}s per NFR1, cached). {exp} | {warm:.2f}s"
    assert signed_in.analysis.trends() == trends, f"No browser crash; same counts after reload. {exp}"


@pytest.mark.tc("TC-116")
@pytest.mark.req("NFR10", "R14.AC1")
def test_tc_116_activity_deterministic(signed_in, backend):
    """Activity deterministic"""
    exp = csv_cases.expected("TC-116")
    _, _, first = _trends(signed_in, backend, "complete")
    signed_in.page.evaluate("localStorage.clear()")
    signed_in.base.reload()
    signed_in.analysis.wait_loaded()
    assert signed_in.analysis.trends() == first, exp


@pytest.mark.tc("TC-117")
@pytest.mark.req("NFR10", "R-AI4")
def test_tc_117_no_ai_in_computed_sections(signed_in, backend, network, context):
    """No AI in computed sections"""
    exp = csv_cases.expected("TC-117")
    blocked_calls = block_ai_routes(context)
    lead, acts = open_analysis(signed_in, backend, "complete")
    a = signed_in.analysis
    assert blocked_calls, "AI calls were blocked"
    assert a.snapshot().get("Status") == lead["lead_status"], f"Snapshot without AI. {exp}"
    assert a.fit_rows(), f"Fit without AI. {exp}"
    assert a.trends(), f"Activity without AI. {exp}"
    sections = {u.rsplit('/', 1)[-1] for u in blocked_calls}
    assert sections <= {"summary", "risks", "next-action"}, f"Only the 3 AI sections call AI. {exp} | {sections}"
    assert not direct_ai_hosts(network), exp
