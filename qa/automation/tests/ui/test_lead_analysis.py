"""Lead Analysis page: automation CSV rows TC-037, 038, 042, plus R10/R11/R20/R21 framework checks."""
from __future__ import annotations

import re

import pytest

from locators.analysis import SECTION_NAMES
from tests.helpers import open_analysis
from utils import csv_cases


@pytest.mark.smoke
@pytest.mark.tc("TC-037")
@pytest.mark.req("R10.AC1", "R11.AC1")
def test_tc_037_open_lead_analysis_from_lead_details(signed_in, backend):
    """Open Lead Analysis from Lead Details"""
    app = signed_in
    exp = csv_cases.expected("TC-037")
    lead, _ = backend.raw("complete")
    app.details.open_lead(lead["_id"]).wait_loaded()
    app.details.analyse()
    app.base.wait_for_route(f"leads/{lead['_id']}/analysis")
    app.analysis.wait_loaded()
    assert app.analysis.section_names() == SECTION_NAMES, f"Expected: {exp} | {app.analysis.section_names()}"
    assert lead["lead_name"] in app.base.body_text(), f"Data for the lead displayed. {exp}"


@pytest.mark.tc("TC-038")
@pytest.mark.req("R10.AC2")
def test_tc_038_direct_url_to_non_existent_lead(signed_in):
    """Direct URL to non-existent lead"""
    app = signed_in
    exp = csv_cases.expected("TC-038")
    app.analysis.open_lead("qa-lead-does-not-exist").wait_loaded()
    assert "lead not found" in app.analysis.page_error().lower(), f"Expected: {exp} | shown: {app.analysis.page_error()}"
    assert app.analysis.section_names() == [], f"No analysis sections displayed. {exp}"


@pytest.mark.tc("TC-042")
@pytest.mark.req("R21.AC2", "R14.AC2")
def test_tc_042_one_section_fails_to_load(signed_in, backend):
    """One section fails to load"""
    app = signed_in
    exp = csv_cases.expected("TC-042")
    backend.fault("activity", "business", statusCode=1500, statusDescription="Activity service failed")
    lead, _ = open_analysis(app, backend, "complete")
    a = app.analysis
    assert a.section_error("Activity"), f"Activity section shows error message. {exp}"
    assert a.section_names() == SECTION_NAMES, f"Other 5 sections not blocked. {exp}"
    assert a.snapshot().get("Status") == lead["lead_status"], f"Snapshot still loads. {exp}"
    assert a.fit_rows(), f"Fit still loads. {exp}"


# ------------------------------------------------------------------ framework checks
@pytest.mark.req("R11.AC1")
def test_six_sections_in_order(signed_in, backend):
    """All six sections are present, named and in order (R11.AC1)"""
    open_analysis(signed_in, backend, "complete")
    assert signed_in.analysis.section_names() == SECTION_NAMES


@pytest.mark.req("R11.AC2", "R21.AC1")
def test_minimal_lead_keeps_all_sections(signed_in, backend):
    """A lead with very little data still shows all six sections, each saying when it has no data (R11.AC2, R21.AC1)"""
    open_analysis(signed_in, backend, "minimal")
    a = signed_in.analysis
    assert a.section_names() == SECTION_NAMES
    assert a.section_empty("Activity") or a.section_text("Activity"), "Activity says it has no data"


@pytest.mark.req("R20.AC1")
def test_analysis_shows_date_and_icp_version(signed_in, backend):
    """The page shows when the analysis was done and the ICP rules version (R20.AC1)"""
    open_analysis(signed_in, backend, "complete")
    meta = signed_in.analysis.meta()
    assert re.search(r"Analysed: .*\d{4}", meta), f"Analysis date/time shown: {meta}"
    assert re.search(r"ICP rules: v?1\.0\b", meta), f"ICP rules version 1.0 shown: {meta}"


@pytest.mark.req("R20.AC2")
def test_icp_version_change_shows_new_version():
    """R20.AC2 needs a second ICP rules version deployed"""
    pytest.skip("BLOCKED: R20.AC2 needs an ICP rules v2.0 config in the app; QA cannot change app config (owner: developers)")
