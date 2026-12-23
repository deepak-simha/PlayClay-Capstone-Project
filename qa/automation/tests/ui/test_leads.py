"""Leads page: automation CSV rows TC-017..028, 109, 138..141, plus R5/R9 framework checks."""
from __future__ import annotations

from urllib.parse import parse_qs, urlparse

import pytest

from utils import csv_cases
from utils import rules_oracle as oracle
from utils.text import blank_or_not_available, looks_invented

FORBIDDEN_HOSTS = ("playclay", "amazonaws.com", "devfocal", "bedrock", "cognito")


def _open(app):
    app.leads.wait_loaded()
    return app.leads


def _first_page_scenarios(dataset, n):
    return [s for s in dataset.org_scenarios()][:n]


@pytest.mark.smoke
@pytest.mark.tc("TC-017")
@pytest.mark.req("R5.AC1", "R5.AC3")
def test_tc_017_display_leads_list_with_all_fields(signed_in, backend, dataset):
    """Display leads list with all fields"""
    exp = csv_cases.expected("TC-017")
    leads = _open(signed_in)
    headers = leads.headers()
    for col in ("Name", "Company", "Email", "Phone", "Source", "status", "owner", "Created"):
        assert any(col.lower() in h.lower() for h in headers), f"Column '{col}' missing. Expected: {exp} | {headers}"
    if not backend.simulated and backend.mode != "integration":
        return
    lead, _ = backend.raw("complete")
    row = leads.row_data(lead["_id"])
    assert row is not None, f"Lead {lead['_id']} not listed. {exp}"
    assert row.name == lead["lead_name"], exp
    assert row.company == lead["company"], exp
    assert row.email == lead["email"], exp
    assert row.phone == lead["phone"], exp
    assert row.source == oracle.first_value(lead, ["enquiry_source", "lead_source"]), exp
    assert row.status == lead["lead_status"], exp
    assert row.owner == oracle.owner_name(lead), exp
    assert row.created, f"Created date shown. {exp}"


UNNAMED = oracle.CONFIG["ui_copy"]["unnamed_lead"]


def _missing_case(app, backend, scenario: str, fields: list[str], tc: str):
    exp = csv_cases.expected(tc)
    leads = _open(app)
    lead, _ = backend.raw(scenario)
    row = leads.row_data(lead["_id"])
    assert row is not None, f"Lead still appears in list. {exp}"
    if "name" in fields:
        assert row.name == UNNAMED, f"Missing name shows '{UNNAMED}' (Q-B5). {exp} | shown '{row.name}'"
    for f in [x for x in fields if x != "name"]:
        value = getattr(row, f)
        assert blank_or_not_available(value), f"{f} must be blank or 'Not available', got '{value}'. {exp}"
        assert not looks_invented(value), exp
    if "company" not in fields and lead.get("company"):
        assert row.company == lead["company"], f"Other fields display normally. {exp}"
    if "email" not in fields and lead.get("email"):
        assert row.email == lead["email"], f"Other fields display normally. {exp}"


@pytest.mark.tc("TC-018")
@pytest.mark.req("R5.AC2")
def test_tc_018_lead_with_missing_name(signed_in, backend):
    """Lead with missing name"""
    _missing_case(signed_in, backend, "missing_name", ["name"], "TC-018")


@pytest.mark.tc("TC-019")
@pytest.mark.req("R5.AC2")
def test_tc_019_lead_with_missing_company(signed_in, backend):
    """Lead with missing company"""
    _missing_case(signed_in, backend, "missing_company", ["company"], "TC-019")


@pytest.mark.tc("TC-020")
@pytest.mark.req("R5.AC2")
def test_tc_020_lead_with_multiple_missing_fields(signed_in, backend):
    """Lead with multiple missing fields"""
    _missing_case(signed_in, backend, "multi_missing", ["name", "email", "owner"], "TC-020")


@pytest.mark.smoke
@pytest.mark.tc("TC-021")
@pytest.mark.req("R6.AC1")
def test_tc_021_select_lead_from_list(signed_in, backend):
    """Select lead from list"""
    app = signed_in
    exp = csv_cases.expected("TC-021")
    _open(app)
    lead, _ = backend.raw("complete")
    app.leads.open_lead(lead["_id"])
    app.base.wait_for_route(f"leads/{lead['_id']}")
    app.details.wait_loaded()
    assert app.details.name() == lead["lead_name"], exp
    assert app.details.company() == lead["company"], exp


@pytest.mark.tc("TC-022")
@pytest.mark.req("R6.AC2")
def test_tc_022_selected_lead_no_longer_exists(signed_in, backend, network):
    """Selected lead no longer exists"""
    app = signed_in
    exp = csv_cases.expected("TC-022")
    _open(app)
    lead, _ = backend.raw("complete")
    backend.delete_lead(lead["_id"])
    app.leads.open_lead(lead["_id"])
    app.details.wait_loaded()
    assert network.to(f"/v1/leads/{lead['_id']}", "GET"), f"BFF GET /v1/leads/:id attempted. {exp}"
    err = app.details.page_error()
    assert "could not be loaded" in err.lower() or "not found" in err.lower(), f"Expected: {exp} | shown: {err}"
    assert not app.details.has_lead(), f"No data from other leads shown. {exp}"


@pytest.mark.tc("TC-023")
@pytest.mark.req("R7.AC1")
def test_tc_023_no_leads_in_organization(app, backend):
    """No leads in organization"""
    exp = csv_cases.expected("TC-023")
    backend.empty_leads()
    app.login()
    leads = _open(app)
    assert leads.row_count() == 0, exp
    assert "There are no leads to show" in leads.status_text(), f"Expected: {exp} | shown: {leads.status_text()}"
    assert not leads.error_text(), f"No error state shown. {exp}"


def _leads_fault(app, backend, tc: str, **fault):
    exp = csv_cases.expected(tc)
    backend.fault("leads", **fault)
    app.login()
    leads = _open(app)
    assert leads.row_count() == 0, f"No lead rows displayed. {exp}"
    return leads.error_text(), exp


@pytest.mark.tc("TC-024")
@pytest.mark.req("R7.AC2")
def test_tc_024_lead_information_api_failure(app, backend):
    """Lead Information API failure"""
    msg, exp = _leads_fault(app, backend, "TC-024", kind="business", statusCode=1500,
                            statusDescription="Internal server error")
    assert msg == "Internal server error", f"Expected API statusDescription. {exp} | shown: {msg}"


@pytest.mark.tc("TC-025")
@pytest.mark.req("R7.AC2", "NFR6")
@pytest.mark.defect("DEF-004")
def test_tc_025_lead_information_api_timeout(app, backend, settings):
    """Lead Information API timeout"""
    exp = csv_cases.expected("TC-025")
    backend.fault("leads", "hang")
    app.login()
    app.leads.wait_loaded(timeout=settings.timeout_wait_s * 1000)
    assert app.leads.error_text() == oracle.CONFIG["upstream_timeout_seconds"]["message"], f"Expected: {exp} | shown: {app.leads.error_text()}"
    assert app.leads.row_count() == 0, exp


@pytest.mark.tc("TC-026")
@pytest.mark.req("R5.AC3")
@pytest.mark.defect("DEF-005")
def test_tc_026_large_lead_list(signed_in, backend, dataset, network):
    """Large lead list"""
    exp = csv_cases.expected("TC-026")
    leads = _open(signed_in)
    page_size = oracle.CONFIG["leads_page_size"]["value"]
    total = len(dataset.org_scenarios())
    assert leads.pager_present(), f"Pagination controls shown. {exp}"
    assert str(total) in leads.total_text(), f"Total badge shows {total}. {exp} | shown: {leads.total_text()}"
    req = network.to("/v1/leads", "GET")[-1]
    limit = parse_qs(urlparse(req["url"]).query).get("limit", ["?"])[0]
    assert leads.row_count() == page_size and limit == str(page_size), \
        f"First page of {page_size} leads. {exp} | rows={leads.row_count()} limit={limit}"


@pytest.mark.security
@pytest.mark.tc("TC-027")
@pytest.mark.req("R5.AC1", "NFR11")
def test_tc_027_special_characters_in_lead_fields(signed_in, backend, dialogs):
    """Special characters in lead fields"""
    exp = csv_cases.expected("TC-027")
    leads = _open(signed_in)
    lead, _ = backend.raw("xss_name")
    row = leads.row_data(lead["_id"])
    assert row is not None and row.name == lead["lead_name"], f"Lead name displayed as text. {exp}"
    assert not dialogs, f"Script executed. {exp}"
    assert not signed_in.page.evaluate("window.__qaXss === 1"), f"Injected handler executed. {exp}"


@pytest.mark.security
@pytest.mark.tc("TC-028")
@pytest.mark.req("NFR5", "R23.AC1")
def test_tc_028_data_source_validation(signed_in, network, settings):
    """Data source validation"""
    exp = csv_cases.expected("TC-028")
    _open(signed_in)
    calls = network.to("/v1/leads", "GET")
    assert calls and all(c["url"].startswith(settings.bff_url) or "/v1/leads" in c["url"] for c in calls), exp
    bad = [r["url"] for r in network.requests if any(h in urlparse(r["url"]).hostname.lower() for h in FORBIDDEN_HOSTS)]
    assert not bad, f"Direct browser->PlayClay/AWS connections: {bad}. {exp}"


@pytest.mark.security
@pytest.mark.tc("TC-109")
@pytest.mark.req("NFR5", "R23.AC1")
def test_tc_109_lead_data_source_only_bff(signed_in, network, settings):
    """Lead data source - only BFF"""
    exp = csv_cases.expected("TC-109")
    _open(signed_in)
    api_hosts = {urlparse(r["url"]).netloc for r in network.api()}
    assert api_hosts == {urlparse(settings.bff_url).netloc}, f"Browser API calls must go only to the BFF. {exp} | {api_hosts}"
    assert network.to("/v1/leads", "GET"), exp


def _filter(app, name, company, tc, network=None):
    exp = csv_cases.expected(tc)
    leads = _open(app)
    loaded = leads.rows()
    before = len(network.to("/v1/leads", "GET")) if network else 0
    leads.filter(name, company)
    shown = leads.rows()
    expect = [r for r in loaded if name.lower() in r.name.lower() and company.lower() in r.company.lower()]
    assert [r.href for r in shown] == [r.href for r in expect], \
        f"Expected: {exp} | shown: {[r.name + ' @ ' + r.company for r in shown]}"
    assert shown, f"At least one matching lead on the current page. {exp}"
    if network:
        assert len(network.to("/v1/leads", "GET")) == before, f"Filtered on current result set (client-side). {exp}"
    return shown


@pytest.mark.tc("TC-138")
@pytest.mark.req("R5.AC4")
def test_tc_138_client_side_filter_by_lead_name(signed_in, network):
    """Client-side filter by lead name"""
    shown = _filter(signed_in, "John", "", "TC-138", network)
    assert all("john" in r.name.lower() for r in shown)


@pytest.mark.tc("TC-139")
@pytest.mark.req("R5.AC4")
def test_tc_139_client_side_filter_by_company_name(signed_in):
    """Client-side filter by company name"""
    shown = _filter(signed_in, "", "Acme", "TC-139")
    assert all("acme" in r.company.lower() for r in shown)


@pytest.mark.tc("TC-140")
@pytest.mark.req("R5.AC4")
def test_tc_140_combined_name_and_company_filters(signed_in):
    """Combined name and company filters"""
    shown = _filter(signed_in, "John", "Acme", "TC-140")
    names = {r.name for r in shown}
    assert "John Doe" in names and "John Smith" not in names and "Jane Doe" not in names, csv_cases.expected("TC-140")


@pytest.mark.tc("TC-141")
@pytest.mark.req("R7.AC2")
def test_tc_141_display_playclay_status_description_on_leads_api_error(app, backend):
    """Display PlayClay statusDescription on Leads API error"""
    msg, exp = _leads_fault(app, backend, "TC-141", kind="business", statusCode=1003,
                            statusDescription="Organization has no access to leads")
    assert msg == "Organization has no access to leads", f"Expected: {exp} | shown: {msg}"


# ------------------------------------------------------------------ framework checks
@pytest.mark.req("R9.AC1", "R5.AC3")
def test_leads_page_has_no_write_controls(signed_in):
    """Leads page shows no create/upload/edit/row-action controls (R9.AC1)"""
    leads = _open(signed_in)
    assert leads.title() == "List of Leads", f"'List of Leads' heading (R5.AC3), got '{leads.title()}'"
    assert leads.filter_controls_present(), "Name and company filters are shown (R5.AC3)"
    assert leads.write_controls() == [], f"Write controls must be absent (R9.AC1): {leads.write_controls()}"


@pytest.mark.security
@pytest.mark.req("R5.AC1")
def test_other_tenant_leads_are_not_listed(signed_in, dataset):
    """A lead from another organisation is never listed (R5, intent section 10)"""
    leads = _open(signed_in)
    other = [s.lead_id for s in dataset.org_scenarios(dataset.other_org_id)]
    assert other and all(leads.row_data(i) is None for i in other)
