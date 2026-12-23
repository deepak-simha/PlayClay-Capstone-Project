"""Authentication & session: automation CSV rows TC-001..016, 123, 125, 131*, 132, 153.

* TC-131 moved to manual (BFF->PlayClay body is not browser-visible); its
  browser-visible part is checked in TC-001 and in tests/api (integration).
"""
from __future__ import annotations

import pytest

from utils import csv_cases
from utils import rules_oracle as oracle
from utils.text import has


def _no_login_request(network) -> bool:
    return not network.to("/v1/auth/login", "POST")


@pytest.mark.smoke
@pytest.mark.tc("TC-001")
@pytest.mark.req("R1.AC1", "R23.AC2", "US-14.AC3")
def test_tc_001_valid_user_signs_in(app, network, context, settings):
    """Valid user signs in successfully"""
    exp = csv_cases.expected("TC-001")
    user, password = settings.credentials()
    app.sign_in.open()
    app.sign_in.sign_in(user, password)
    app.base.wait_for_route("leads", timeout=20_000)
    assert app.base.is_on("leads"), f"Expected: {exp} | actual route: {app.base.route()}"
    login = network.to("/v1/auth/login", "POST")
    assert login, f"Expected credentials sent via the BFF. {exp}"
    cookies = [c for c in context.cookies() if c["httpOnly"]]
    if settings.real_bff:
        assert cookies, f"Expected an HttpOnly session cookie. {exp}"
    assert "cognitoToken" not in (app.page.evaluate("JSON.stringify(window.localStorage)") or ""), exp


@pytest.mark.tc("TC-002")
@pytest.mark.req("R1.AC2")
@pytest.mark.defect("DEF-001")
def test_tc_002_sign_in_with_empty_username(app, network):
    """Sign-in with empty username"""
    exp = csv_cases.expected("TC-002")
    app.sign_in.open()
    app.sign_in.wait_ready()
    app.sign_in.fill(None, "any-password-QA")
    app.sign_in.click_submit()
    app.sign_in.wait_for_field_errors(1)
    errors = " | ".join(app.sign_in.field_errors())
    assert _no_login_request(network), f"Expected no sign-in attempt. {exp}"
    assert app.base.is_on("sign-in"), exp
    assert has(errors, "User name is required"), f"Expected: {exp} | shown: '{errors}'"


@pytest.mark.tc("TC-003")
@pytest.mark.req("R1.AC2")
@pytest.mark.defect("DEF-001")
def test_tc_003_sign_in_with_empty_password(app, network, settings):
    """Sign-in with empty password"""
    exp = csv_cases.expected("TC-003")
    app.sign_in.open()
    app.sign_in.wait_ready()
    app.sign_in.fill(settings.credentials()[0], None)
    app.sign_in.click_submit()
    app.sign_in.wait_for_field_errors(1)
    errors = " | ".join(app.sign_in.field_errors())
    assert _no_login_request(network), f"Expected no sign-in attempt. {exp}"
    assert app.base.is_on("sign-in"), exp
    assert has(errors, "Password is required"), f"Expected: {exp} | shown: '{errors}'"


@pytest.mark.tc("TC-004")
@pytest.mark.req("R1.AC2")
@pytest.mark.defect("DEF-001")
def test_tc_004_sign_in_with_both_fields_empty(app, network):
    """Sign-in with both fields empty"""
    exp = csv_cases.expected("TC-004")
    app.sign_in.open()
    app.sign_in.wait_ready()
    app.sign_in.click_submit()
    app.sign_in.wait_for_field_errors(2)
    errors = app.sign_in.field_errors()
    assert _no_login_request(network), f"Expected no sign-in attempt. {exp}"
    assert app.base.is_on("sign-in"), exp
    assert len(errors) >= 2, f"Expected: {exp} | shown: {errors}"
    assert has(" | ".join(errors), "User name is required") and has(" | ".join(errors), "Password is required"), exp


def _wrong_login(app, backend, user: str, password: str) -> str:
    app.sign_in.open()
    app.sign_in.sign_in(user, password)
    return app.sign_in.form_error(timeout=15_000)


@pytest.mark.tc("TC-005")
@pytest.mark.req("R2.AC1")
def test_tc_005_sign_in_with_incorrect_username(app, backend, settings):
    """Sign-in with incorrect username"""
    exp = csv_cases.expected("TC-005")
    msg = _wrong_login(app, backend, "wrong.user@qa-org.example", settings.credentials()[1])
    assert msg, f"Expected: {exp}"
    if backend.mode in ("intercept", "integration", "staging"):
        assert msg == "Invalid credentials", f"Expected the exact PlayClay statusDescription. {exp} | shown: {msg}"
    assert app.base.is_on("sign-in"), exp


@pytest.mark.tc("TC-006")
@pytest.mark.req("R2.AC1")
def test_tc_006_sign_in_with_incorrect_password(app, backend, settings):
    """Sign-in with incorrect password"""
    exp = csv_cases.expected("TC-006")
    msg = _wrong_login(app, backend, settings.credentials()[0], "wrong-password-QA-1")
    assert msg, f"Expected: {exp}"
    if backend.mode in ("intercept", "integration", "staging"):
        assert msg == "Invalid credentials", f"Expected the exact PlayClay statusDescription. {exp} | shown: {msg}"
    assert app.base.is_on("sign-in"), exp


@pytest.mark.tc("TC-007")
@pytest.mark.req("R2.AC2")
def test_tc_007_authentication_service_unavailable(app, backend, network, settings):
    """Authentication Service unavailable"""
    exp = csv_cases.expected("TC-007")
    backend.fault("login", "down")
    msg = _wrong_login(app, backend, *settings.credentials())
    assert msg, f"Expected an error message. {exp}"
    assert app.base.is_on("sign-in"), exp
    assert not network.to("/v1/leads"), f"No lead data may be requested or displayed. {exp}"


@pytest.mark.tc("TC-008")
@pytest.mark.req("R2.AC2", "NFR6")
@pytest.mark.defect("DEF-004")
def test_tc_008_authentication_service_timeout(app, backend, settings):
    """Authentication Service timeout"""
    exp = csv_cases.expected("TC-008")
    backend.fault("login", "hang")
    app.sign_in.open()
    app.sign_in.sign_in(*settings.credentials())
    msg = app.sign_in.form_error(timeout=settings.timeout_wait_s * 1000)
    assert msg == oracle.CONFIG["upstream_timeout_seconds"]["message"], f"Expected: {exp} | shown: {msg}"
    assert app.base.is_on("sign-in"), exp


@pytest.mark.tc("TC-009")
@pytest.mark.req("R3.AC1")
def test_tc_009_expired_session_on_page_refresh(signed_in, context):
    """Expired session on page refresh"""
    app = signed_in
    exp = csv_cases.expected("TC-009")
    app.leads.wait_loaded()
    context.clear_cookies()  # the session cookie is gone, as after expiry
    app.base.reload()
    app.base.wait_for_route("sign-in", timeout=15_000)
    assert app.base.is_on("sign-in"), exp
    assert app.leads.row_count() == 0, f"No lead data may be displayed. {exp}"


@pytest.mark.tc("TC-010")
@pytest.mark.req("R3.AC1", "R23.AC3")
def test_tc_010_expired_session_during_api_call(signed_in, backend, dataset):
    """Expired session during API call"""
    app = signed_in
    exp = csv_cases.expected("TC-010")
    app.leads.wait_loaded()
    backend.expire_session()
    if backend.mode == "integration":
        backend.fault("lead", "unauthorized")
    app.leads.open_lead(backend.lead_id("complete"))
    app.base.wait_for_route("sign-in", timeout=15_000)
    assert app.base.is_on("sign-in"), exp
    assert not app.details.has_lead(), f"No data displayed. {exp}"


@pytest.mark.tc("TC-011")
@pytest.mark.req("R3.AC2", "R23.AC3")
def test_tc_011_direct_url_access_with_expired_session(app):
    """Direct URL access with expired session"""
    _guard_check(app, "leads", "TC-011")


@pytest.mark.tc("TC-012")
@pytest.mark.req("R3.AC2", "R23.AC3")
def test_tc_012_direct_url_to_lead_details_with_no_session(app, backend):
    """Direct URL to Lead Details with no session"""
    _guard_check(app, f"leads/{backend.lead_id('complete')}", "TC-012")


@pytest.mark.tc("TC-013")
@pytest.mark.req("R3.AC2", "R23.AC3")
def test_tc_013_direct_url_to_lead_analysis_with_no_session(app, backend):
    """Direct URL to Lead Analysis with no session"""
    _guard_check(app, f"leads/{backend.lead_id('complete')}/analysis", "TC-013")


def _guard_check(app, path: str, tc: str) -> None:
    exp = csv_cases.expected(tc)
    app.page.context.clear_cookies()
    app.base.open(path)
    app.base.wait_for_route("sign-in", timeout=15_000)
    assert app.base.is_on("sign-in"), f"Expected: {exp} | route: {app.base.route()}"
    shown = app.leads.row_count() + len(app.analysis.section_names()) + int(app.details.has_lead())
    assert shown == 0, f"No data may be displayed. {exp}"


@pytest.mark.smoke
@pytest.mark.tc("TC-014")
@pytest.mark.req("R4.AC1")
def test_tc_014_user_signs_out_successfully(signed_in, network, context, settings):
    """User signs out successfully"""
    app = signed_in
    exp = csv_cases.expected("TC-014")
    app.leads.wait_loaded()
    app.base.sign_out()
    app.base.wait_for_route("sign-in")
    app.page.wait_for_timeout(500)
    assert network.to("/v1/auth/logout", "POST"), f"Expected BFF POST /v1/auth/logout. {exp}"
    assert app.base.is_on("sign-in"), exp
    assert not [c for c in context.cookies() if c["name"] == "playclay.sid" and c["value"]], \
        f"Expected the HttpOnly cookie cleared. {exp}"


@pytest.mark.tc("TC-015")
@pytest.mark.req("R4.AC2")
def test_tc_015_back_button_after_sign_out(signed_in):
    """Back button after sign-out"""
    app = signed_in
    exp = csv_cases.expected("TC-015")
    app.leads.wait_loaded()
    app.base.sign_out()
    app.base.wait_for_route("sign-in")
    app.page.wait_for_timeout(300)
    app.page.go_back()
    app.page.wait_for_timeout(1500)
    assert app.base.is_on("sign-in"), f"Expected: {exp} | route: {app.base.route()}"
    assert app.leads.row_count() == 0, f"No lead data shown. {exp}"


@pytest.mark.security
@pytest.mark.tc("TC-016")
@pytest.mark.req("NFR3", "US-14.AC3")
def test_tc_016_credentials_not_stored_in_browser(signed_in, settings):
    """Credentials not stored in browser"""
    app = signed_in
    exp = csv_cases.expected("TC-016")
    app.leads.wait_loaded()
    user, password = settings.credentials()
    dump = str(app.storage())
    assert password not in dump, f"Password found in browser storage. {exp}"
    assert user not in dump, f"User name found in browser storage. {exp}"
    assert "cognito" not in dump.lower(), f"Token found in browser storage. {exp}"


@pytest.mark.security
@pytest.mark.tc("TC-123")
@pytest.mark.req("R2.AC1", "NFR11")
def test_tc_123_sql_injection_attempt(app, network):
    """SQL injection attempt"""
    exp = csv_cases.expected("TC-123")
    app.sign_in.open()
    app.sign_in.sign_in("admin' OR '1'='1", "anything")
    msg = app.sign_in.form_error(timeout=15_000)
    assert msg, f"Expected sign-in to fail. {exp}"
    assert app.base.is_on("sign-in"), exp
    assert not network.to("/v1/leads"), f"No data exposed. {exp}"


@pytest.mark.security
@pytest.mark.tc("TC-125")
@pytest.mark.req("R1.AC2", "NFR11")
def test_tc_125_very_long_input_strings(app, settings):
    """Very long input strings"""
    exp = csv_cases.expected("TC-125")
    app.sign_in.open()
    app.sign_in.wait_ready()
    limit = oracle.CONFIG["login_max_length"]["value"]
    app.sign_in.fill("u" * 10_000, "p" * 64)
    typed = app.sign_in.username.input_value()
    app.sign_in.click_submit()
    app.page.wait_for_timeout(2_000)
    assert app.base.is_on("sign-in"), exp
    too_long = has(" ".join(app.sign_in.field_errors()) + app.sign_in.form_error_now(), "User name is too long")
    assert len(typed) <= limit or too_long, f"Input validated (max {limit}, NFR11). {exp} | kept {len(typed)} chars"
    app.sign_in.username.fill("")
    # application still usable: a normal sign-in works afterwards
    app.sign_in.fill(*settings.credentials())
    app.sign_in.click_submit()
    app.base.wait_for_route("leads", timeout=20_000)
    assert app.base.is_on("leads"), f"Application must remain functional. {exp}"


@pytest.mark.tc("TC-132")
@pytest.mark.req("R2.AC1")
def test_tc_132_display_playclay_status_description_on_failed_sign_in(app, backend, settings, context):
    """Display PlayClay statusDescription on failed sign-in"""
    exp = csv_cases.expected("TC-132")
    backend.fault("login", "business", statusCode=1001, statusDescription="Invalid credentials")
    msg = _wrong_login(app, backend, *settings.credentials())
    assert msg == "Invalid credentials", f"Expected: {exp} | shown: {msg}"
    assert app.base.is_on("sign-in"), exp
    assert not [c for c in context.cookies() if c["name"] == "playclay.sid"], f"No token/session stored. {exp}"


@pytest.mark.security
@pytest.mark.tc("TC-153")
@pytest.mark.req("NFR3", "R23.AC2", "US-14.AC3")
def test_tc_153_token_in_bff_session_only(signed_in, network, settings, context):
    """Token in BFF session only not in browser persistent storage"""
    app = signed_in
    exp = csv_cases.expected("TC-153")
    app.leads.wait_loaded()
    dump = str(app.storage())
    assert "cognito" not in dump.lower() and "eyJ" not in dump, f"{exp}"
    assert "playclay.sid" not in app.page.evaluate("document.cookie"), f"Session id must not be readable by JS. {exp}"
    bodies = " ".join(str(r["body"]) for r in network.api())
    assert "cognitoToken" not in bodies, exp
    app.base.sign_out()
    app.base.wait_for_route("sign-in")
    app.page.wait_for_timeout(300)
    assert not [c for c in context.cookies() if c["name"] == "playclay.sid" and c["value"]], \
        f"Token cleared on sign-out. {exp}"
