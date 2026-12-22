"""Lead Details: automation CSV rows TC-030..034, 110, 142, plus R8/R9/R10 framework checks."""
from __future__ import annotations

from urllib.parse import urlparse

import pytest

from utils import csv_cases
from utils import rules_oracle as oracle
from utils.data_loader import utcnow
from utils.text import has


def _open(app, backend, scenario: str):
    lead, acts = backend.raw(scenario)
    app.details.open_lead(lead["_id"]).wait_loaded()
    return lead, acts


@pytest.mark.tc("TC-030")
@pytest.mark.req("R8.AC2")
@pytest.mark.defect("DEF-013")
def test_tc_030_lead_with_no_activities(signed_in, backend):
    """Lead with no activities"""
    exp = csv_cases.expected("TC-030")
    lead, _ = _open(signed_in, backend, "no_activity")
    d = signed_in.details
    assert d.name() == lead["lead_name"], f"Lead fields displayed. {exp}"
    assert d.timeline_entries() == [] or all("Lead created" in e for e in d.timeline_entries()), exp
    assert has(d.timeline_message(), "No activity yet"), f"Expected: {exp} | shown: {d.timeline_message()}"
    assert "nothing scheduled" in d.next_up_text().lower() or "no " in d.next_up_text().lower(), \
        f"No activity in Next up panel. {exp}"


def _activity_failure(app, backend, tc: str, **fault):
    exp = csv_cases.expected(tc)
    backend.fault("activity", **fault)
    lead, _ = _open(app, backend, "complete")
    d = app.details
    assert d.name() == lead["lead_name"], f"Lead fields displayed normally. {exp}"
    assert d.company() == lead["company"], exp
    assert d.analyse_button().is_visible(), f"Page remains functional. {exp}"
    return d.timeline_error(), exp


@pytest.mark.tc("TC-031")
@pytest.mark.req("R8.AC3", "R21.AC2")
def test_tc_031_activities_api_failure(signed_in, backend):
    """Activities API failure"""
    msg, exp = _activity_failure(signed_in, backend, "TC-031", kind="business", statusCode=1500,
                                 statusDescription="Activity service failed")
    assert msg == "Activity service failed", f"Timeline shows API statusDescription. {exp} | shown: {msg}"


@pytest.mark.tc("TC-032")
@pytest.mark.req("R8.AC3", "NFR6")
@pytest.mark.defect("DEF-004")
def test_tc_032_activities_api_timeout(signed_in, backend, settings):
    """Activities API timeout"""
    exp = csv_cases.expected("TC-032")
    backend.fault("activity", "hang")
    lead, _ = backend.raw("complete")
    signed_in.details.open_lead(lead["_id"])
    signed_in.page.wait_for_selector("section.timeline p.pc-error", timeout=settings.timeout_wait_s * 1000)
    shown = signed_in.details.timeline_error()
    assert shown == oracle.CONFIG["upstream_timeout_seconds"]["message"], f"Expected: {exp} | shown: {shown}"
    assert signed_in.details.has_lead(), f"Lead fields displayed. {exp}"


@pytest.mark.tc("TC-142")
@pytest.mark.req("R8.AC3")
def test_tc_142_display_playclay_status_description_on_activities_api_error(signed_in, backend):
    """Display PlayClay statusDescription on Activities API error"""
    msg, exp = _activity_failure(signed_in, backend, "TC-142", kind="business", statusCode=1500,
                                 statusDescription="Activities temporarily unavailable")
    assert msg == "Activities temporarily unavailable", f"Expected: {exp} | shown: {msg}"
    assert signed_in.details.timeline_entries() == [], f"No activities shown. {exp}"


@pytest.mark.security
@pytest.mark.tc("TC-034")
@pytest.mark.req("R9.AC2")
def test_tc_034_no_mutating_api_calls(signed_in, backend, network):
    """No mutating API calls"""
    exp = csv_cases.expected("TC-034")
    signed_in.leads.wait_loaded()
    lead, _ = backend.raw("complete")
    signed_in.leads.open_lead(lead["_id"])
    signed_in.details.wait_loaded()
    signed_in.details.show_empty_fields()
    signed_in.page.wait_for_timeout(500)
    browse = [r for r in network.api() if "/v1/auth/login" not in r["url"]]
    writes = [f"{r['method']} {r['url']}" for r in browse if r["method"] not in ("GET", "OPTIONS")]
    assert not writes, f"Only GET requests via BFF while browsing. {exp} | {writes}"
    if backend.mode == "integration":
        upstream = [r for r in backend.upstream_requests() if r["method"] != "GET" and "login" not in r["path"]]
        assert not upstream, f"No POST/PUT/PATCH/DELETE to PlayClay APIs. {exp} | {upstream}"


@pytest.mark.security
@pytest.mark.tc("TC-110")
@pytest.mark.req("NFR5", "R23.AC1")
def test_tc_110_activity_data_source_only_bff(signed_in, backend, network, settings):
    """Activity data source - only BFF"""
    exp = csv_cases.expected("TC-110")
    _open(signed_in, backend, "complete")
    assert network.to("/v1/activity", "GET"), f"Browser calls BFF /v1/activity. {exp}"
    hosts = {urlparse(r["url"]).netloc for r in network.api()}
    assert hosts == {urlparse(settings.bff_url).netloc}, f"All activity data via BFF proxy. {exp} | {hosts}"
    if backend.mode == "integration":
        assert any(r["path"].endswith("/activity") and r["authorization_present"]
                   for r in backend.upstream_requests()), f"BFF calls PlayClay Activity server-side. {exp}"


# ------------------------------------------------------------------ framework checks
@pytest.mark.req("R8.AC1", "R8.AC4")
def test_lead_details_header_tiles_about_and_timeline(signed_in, backend):
    """Lead Details shows breadcrumb, header, tiles, About and a dated timeline (R8.AC1, R8.AC4)"""
    lead, acts = _open(signed_in, backend, "complete")
    d = signed_in.details
    assert d.breadcrumb().startswith("Leads") and lead["lead_name"] in d.breadcrumb()
    assert d.status() == lead["lead_status"] and d.company() == lead["company"]
    assert oracle.owner_name(lead) in d.owner()
    tiles = d.tiles()
    for name in ("Status", "Days as Lead", "Expected Revenue", "Open Activities", "Last Activity"):
        assert name in tiles, f"Tile '{name}' missing: {list(tiles)}"
    age = oracle.lead_age_days(lead, utcnow())
    assert str(age) in tiles["Days as Lead"], f"Days as lead = {age}, tile shows {tiles['Days as Lead']}"
    assert "12" in tiles["Expected Revenue"].replace(",", ""), tiles["Expected Revenue"]
    about = d.about()
    assert about.get("Company") == lead["company"]
    assert len(d.timeline_entries()) >= min(len(acts), 1)


@pytest.mark.req("R8.AC4")
@pytest.mark.defect("DEF-003")
def test_status_path_shows_stages_with_current_highlighted(signed_in, backend):
    """Status path lists New, Open, Working, Converted, Not Converted with the current stage marked (R8.AC4)"""
    _open(signed_in, backend, "status_working")
    stages = signed_in.details.status_path_stages()
    assert stages == ["New", "Open", "Working", "Converted", "Not Converted"], f"Rendered stages: {stages}"
    assert signed_in.details.current_stage() == "Working", "Current stage (Working) is highlighted"


@pytest.mark.req("R8.AC4")
def test_next_up_panel_shows_upcoming_activity(signed_in, backend):
    """Next up panel shows the next scheduled activity from the Activities API (R8.AC4)"""
    _open(signed_in, backend, "upcoming_activity")
    text = signed_in.details.next_up_text()
    assert "Planned discovery meeting" in text, f"Next up shows the scheduled meeting, got: {text}"


@pytest.mark.req("R9.AC1", "R10.AC3")
def test_lead_details_read_only_with_analyse_button(signed_in, backend):
    """No Edit/Convert/Log activity/New quote controls; Analyse lead is visible (R9.AC1, R10.AC3)"""
    _open(signed_in, backend, "complete")
    d = signed_in.details
    assert d.analyse_button().is_visible(), "Analyse lead primary action visible"
    assert d.write_controls() == [], f"Write controls must be absent: {d.write_controls()}"


@pytest.mark.security
@pytest.mark.req("R5.AC1", "R23.AC3")
def test_other_tenant_lead_cannot_be_opened(signed_in, dataset):
    """A lead id from another organisation does not load (R23.AC3, intent section 10)"""
    other = dataset.org_scenarios(dataset.other_org_id)[0]
    signed_in.details.open_lead(other.lead_id).wait_loaded()
    assert not signed_in.details.has_lead(), "Other-tenant lead must not be shown"
    assert "Other Tenant Person" not in signed_in.base.body_text()
