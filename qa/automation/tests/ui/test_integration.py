"""End-to-end and cross-cutting: automation CSV rows TC-119..122, 124."""
from __future__ import annotations

import pytest

from locators.analysis import SECTION_NAMES
from tests.helpers import open_analysis
from utils import csv_cases
from utils.blocked import need_ai
from utils.text import has


@pytest.mark.smoke
@pytest.mark.tc("TC-119")
@pytest.mark.req("US-13.AC2", "R1.AC1", "R5.AC1", "R6.AC1", "R8.AC1", "R10.AC1", "R11.AC1", "R19.AC1", "R4.AC1")
def test_tc_119_complete_user_journey_end_to_end(app, backend, network):
    """Complete user journey - end to end"""
    exp = csv_cases.expected("TC-119")
    app.login()
    app.leads.wait_loaded()
    assert network.to("/v1/leads", "GET"), f"Leads list loaded via BFF. {exp}"
    lead, _ = backend.raw("complete")
    app.leads.open_lead(lead["_id"])
    app.details.wait_loaded()
    assert app.details.name() == lead["lead_name"], f"Lead Details displayed. {exp}"
    app.details.analyse()
    app.analysis.wait_loaded()
    assert app.analysis.section_names() == SECTION_NAMES, f"Analysis page loads with 6 sections. {exp}"
    if backend.ai_content:
        app.analysis.accept_button().click()
        assert has(app.analysis.section_text("Next best action"), "Recorded"), f"Decision recorded. {exp}"
    app.base.sign_out()
    app.base.wait_for_route("sign-in")
    assert app.base.is_on("sign-in"), f"Sign-out successful. {exp}"
    if not backend.ai_content:
        pytest.skip("BLOCKED: step 6 (accept next best action) needs Bedrock output (owner: developers)")


@pytest.mark.tc("TC-120")
@pytest.mark.req("R21.AC2", "R7.AC2", "R8.AC3")
def test_tc_120_concurrent_api_failures(app, backend):
    """Concurrent API failures"""
    exp = csv_cases.expected("TC-120")
    backend.fault("leads", "business", statusCode=1500, statusDescription="Leads service failed")
    backend.fault("activity", "business", statusCode=1500, statusDescription="Activity service failed")
    app.login()
    app.leads.wait_loaded()
    assert app.leads.error_text() == "Leads service failed", f"Clear error for the Leads failure. {exp}"
    lead, _ = open_analysis(app, backend, "complete")
    a = app.analysis
    assert a.section_error("Activity") == "Activity service failed", f"Clear error for Activities. {exp}"
    assert a.section_names() == SECTION_NAMES and a.fit_rows(), f"Available sections still function. {exp}"
    app.details.open_lead(lead["_id"]).wait_loaded()
    assert app.details.has_lead() and app.details.timeline_error(), f"No cascading failures. {exp}"


@pytest.mark.tc("TC-121")
@pytest.mark.req("R-AI1", "R-AI5", "R16.AC2")
@pytest.mark.defect("DEF-006")
def test_tc_121_ai_statement_validation(signed_in, backend):
    """AI statement validation"""
    exp = csv_cases.expected("TC-121")
    need_ai(backend)
    open_analysis(signed_in, backend, "complete")
    a = signed_in.analysis
    summary = a.statements("AI summary")
    assert summary and all(c >= 1 for _, c in summary), f"Summary statements cite sources. {exp}"
    reason_chips = a.chips("Next best action")
    risk_rows = a.section("Risks and gaps").locator("li.risk-row")
    risk_sources = [[c.strip() for c in r.locator(".chip").all_text_contents()] for r in risk_rows.all()]
    assert reason_chips and all(risk_sources), \
        f"All AI statements (summary, risks, next action) have source citations. {exp}"
    generic = [c for c in a.chips("AI summary") + reason_chips + sum(risk_sources, []) if c in ("Lead field", "Risk")]
    assert not generic, f"Citations name the actual field (DEF-006). {exp} | {generic}"


@pytest.mark.tc("TC-122")
@pytest.mark.req("R-AI2", "R16.AC3", "R18.AC2")
def test_tc_122_ai_insufficient_data_handling(signed_in, backend):
    """AI insufficient data handling"""
    exp = csv_cases.expected("TC-122")
    need_ai(backend)
    open_analysis(signed_in, backend, "minimal")
    a = signed_in.analysis
    assert a.statements("AI summary") == [] and has(a.section_text("AI summary"), "not enough data"), exp
    assert a.next_action_label() == "" and has(a.section_text("Next best action"), "not enough data"), exp


@pytest.mark.security
@pytest.mark.tc("TC-124")
@pytest.mark.req("R5.AC1", "R8.AC1", "R12.AC1")
def test_tc_124_xss_attempt_in_lead_data(signed_in, backend, dialogs):
    """XSS attempt in lead data"""
    exp = csv_cases.expected("TC-124")
    lead, _ = backend.raw("xss_name")
    signed_in.leads.wait_loaded()
    assert signed_in.leads.row_data(lead["_id"]).name == lead["lead_name"], f"Leads page shows text. {exp}"
    signed_in.details.open_lead(lead["_id"]).wait_loaded()
    assert signed_in.details.name() == lead["lead_name"], f"Lead Details shows text. {exp}"
    signed_in.analysis.open_lead(lead["_id"]).wait_loaded()
    assert lead["lead_name"] in signed_in.base.body_text(), f"Analysis shows text. {exp}"
    assert not dialogs and not signed_in.page.evaluate("window.__qaXss === 1"), f"Script NOT executed. {exp}"
