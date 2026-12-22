"""Fit section: automation CSV rows TC-052..060, 115. Oracle: rules_oracle.fit (R13 v1.0)."""
from __future__ import annotations

import pytest

from tests.helpers import block_ai_routes, direct_ai_hosts, open_analysis
from utils import csv_cases
from utils import rules_oracle as oracle
from utils.text import has, percent

LABELS = {c["id"]: c["label"] for c in oracle.CONFIG["icp"]["criteria"]}


def _fit(app, backend, scenario):
    lead, _ = open_analysis(app, backend, scenario)
    return lead, oracle.fit(lead), app.analysis


def _assert_rows(page, expected: oracle.FitResult, exp: str, missing_alias=("Missing",)):
    shown = {r.label: r.result for r in page.fit_rows()}
    for c in expected.criteria:
        allowed = missing_alias if c.result == "Missing" else (c.result,)
        assert shown.get(c.label) in allowed, f"{c.label}: expected {allowed}, shown {shown.get(c.label)}. {exp}"


@pytest.mark.tc("TC-052")
@pytest.mark.req("R13.AC1")
def test_tc_052_perfect_icp_match(signed_in, backend):
    """Perfect ICP match"""
    exp = csv_cases.expected("TC-052")
    lead, want, page = _fit(signed_in, backend, "perfect_fit")
    assert want.score == 100.0 and all(c.result == "Match" for c in want.criteria)
    _assert_rows(page, want, exp)
    assert percent(page.fit_score_text()) == 100.0, f"Fit score: 100%. {exp} | shown: {page.fit_score_text()}"
    assert "1.0" in page.meta(), f"ICP v1.0. {exp}"


@pytest.mark.tc("TC-053")
@pytest.mark.req("R13.AC1", "R13.AC2")
def test_tc_053_partial_icp_match_73_5(signed_in, backend):
    """Partial ICP match - 73.5%"""
    exp = csv_cases.expected("TC-053")
    lead, want, page = _fit(signed_in, backend, "fit_partial_example")
    assert want.score == 73.5
    _assert_rows(page, want, exp)  # Q-B6: empty rating is "Missing" and left out of the score
    assert percent(page.fit_score_text()) == want.score, f"Fit score 73.5%. {exp} | shown: {page.fit_score_text()}"
    assert has(page.fit_score_text(), "Strong fit"), f"73.5% is a Strong fit (R13: 70% or more). {exp}"


@pytest.mark.tc("TC-054")
@pytest.mark.req("R13.AC2")
def test_tc_054_missing_icp_field_value(signed_in, backend):
    """Missing ICP field value"""
    exp = csv_cases.expected("TC-054")
    lead, want, page = _fit(signed_in, backend, "fit_missing_industry")
    assert page.fit_result("Industry") == "Missing", f"Industry flagged as Missing. {exp}"
    assert percent(page.fit_score_text()) == want.score, \
        f"Score on remaining 4 fields = {want.score}%. {exp} | shown: {page.fit_score_text()}"


@pytest.mark.tc("TC-055")
@pytest.mark.req("R13.AC3")
def test_tc_055_company_size_not_available(signed_in, backend):
    """Company size not available"""
    exp = csv_cases.expected("TC-055")
    _, want, page = _fit(signed_in, backend, "complete")
    assert page.fit_result("Company size") == "Not available", f"Expected: {exp}"
    _assert_rows(page, want, exp)


@pytest.mark.tc("TC-056")
@pytest.mark.req("R13.AC3")
def test_tc_056_country_not_available(signed_in, backend):
    """Country not available"""
    exp = csv_cases.expected("TC-056")
    _, want, page = _fit(signed_in, backend, "complete")
    assert page.fit_result("Country") == "Not available", f"Expected: {exp}"
    _assert_rows(page, want, exp)


@pytest.mark.tc("TC-057")
@pytest.mark.req("R13.AC1")
@pytest.mark.defect("DEF-010")
def test_tc_057_no_icp_match_0(signed_in, backend):
    """No ICP match - 0%"""
    exp = csv_cases.expected("TC-057")
    _, want, page = _fit(signed_in, backend, "fit_no_match")
    assert want.score == 0.0
    _assert_rows(page, want, exp)
    assert percent(page.fit_score_text()) == 0.0, f"Fit score: 0%. {exp}"
    assert has(page.fit_score_text(), "Weak fit"), f"Fit level 'Weak fit'. {exp} | shown: {page.fit_score_text()}"


def _fit_values(page):
    return page.fit_score_text(), [(r.label, r.value, r.result) for r in page.fit_rows()]


@pytest.mark.tc("TC-058")
@pytest.mark.req("R13.AC1", "NFR10")
def test_tc_058_deterministic_fit_calculation(signed_in, backend):
    """Deterministic fit calculation"""
    exp = csv_cases.expected("TC-058")
    _fit(signed_in, backend, "complete")
    runs = [_fit_values(signed_in.analysis)]
    for _ in range(3):
        signed_in.page.evaluate("localStorage.clear()")
        signed_in.base.reload()
        signed_in.analysis.wait_loaded()
        runs.append(_fit_values(signed_in.analysis))
    assert all(r == runs[0] for r in runs), f"{exp} | {runs}"
    assert "ICP rules: 1.0" in signed_in.analysis.meta() or "1.0" in signed_in.analysis.meta(), exp


@pytest.mark.tc("TC-059")
@pytest.mark.req("R13.AC1", "NFR10", "R-AI4", "R20.AC1")
def test_tc_059_fit_computed_without_ai(signed_in, backend, network, context):
    """Fit computed without AI"""
    exp = csv_cases.expected("TC-059")
    blocked_calls = block_ai_routes(context)
    lead, want, page = _fit(signed_in, backend, "complete")
    assert blocked_calls, "AI routes were called and blocked"
    _assert_rows(page, want, exp)
    assert percent(page.fit_score_text()) == want.score, f"Fit renders with AI unreachable. {exp}"
    assert "1.0" in page.meta(), f"Version number displayed (v1.0). {exp}"
    assert not direct_ai_hosts(network), exp


@pytest.mark.tc("TC-060")
@pytest.mark.req("R13.AC2")
def test_tc_060_all_icp_fields_missing(signed_in, backend):
    """All ICP fields missing"""
    exp = csv_cases.expected("TC-060")
    _, want, page = _fit(signed_in, backend, "fit_all_missing")
    assert want.score is None
    _assert_rows(page, want, exp, missing_alias=("Missing",))
    text = page.fit_score_text()
    assert any(has(text, t) for t in ("N/A", "0%", "Not enough data")), \
        f"Score N/A or 0% with a clear missing-data indication. {exp} | shown: {text}"


@pytest.mark.tc("TC-115")
@pytest.mark.req("NFR10", "R13.AC1")
def test_tc_115_fit_deterministic(signed_in, backend):
    """Fit deterministic"""
    exp = csv_cases.expected("TC-115")
    _fit(signed_in, backend, "fit_partial_example")
    first = _fit_values(signed_in.analysis)
    signed_in.page.evaluate("localStorage.clear()")
    signed_in.base.reload()
    signed_in.analysis.wait_loaded()
    assert _fit_values(signed_in.analysis) == first, exp


@pytest.mark.req("R13.AC1")
@pytest.mark.parametrize("scenario", ["fit_substring_trap", "fit_vp_sales"])
def test_fit_value_outside_icp_lists(signed_in, backend, scenario):
    """A filled value outside the ICP lists is No match; partial text does not match (Q-B3)"""
    lead, want, page = _fit(signed_in, backend, scenario)
    assert page.fit_result("Buyer role") == "No match", f"'{lead['title']}' is not a listed value (Q-B3)"
    _assert_rows(page, want, "Q-B3")
    assert percent(page.fit_score_text()) == want.score, f"score {want.score}% | {page.fit_score_text()}"
    assert has(page.fit_score_text(), want.band), f"band {want.band} | {page.fit_score_text()}"


@pytest.mark.req("R13.AC1")
def test_fit_bands(signed_in, backend):
    """Bands: Strong >= 70, Moderate 40-69.9, Weak < 40 (Q-B3)"""
    for scenario in ("fit_partial_example", "fit_moderate", "fit_no_match"):
        lead, want, page = _fit(signed_in, backend, scenario)
        assert has(page.fit_score_text(), want.band), f"{scenario}: {want.score}% {want.band} | {page.fit_score_text()}"
