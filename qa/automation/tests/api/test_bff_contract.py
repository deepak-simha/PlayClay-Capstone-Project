"""Real BFF checks (integration mode only: developers' BFF + fake PlayClay).

These reach parts the browser cannot see. They complement the rows moved to
manual (TC-094, 096, 107, 108, 131) without replacing them, because the
BFF->Bedrock call itself still needs Bedrock (owner: developers).
"""
from __future__ import annotations

import pytest

from utils import rules_oracle as oracle

pytestmark = [pytest.mark.modes("integration")]


def _bff(signed_in, settings, method: str, path: str, data: dict | None = None):
    req = signed_in.page.request  # shares the browser's session cookie
    url = settings.bff_url + path
    return req.post(url, data=data) if method == "POST" else req.get(url)


@pytest.mark.security
@pytest.mark.req("R22.AC2", "R22.AC4", "NFR4", "US-14.AC1")
def test_bff_model_input_strips_deny_list_any_casing(signed_in, backend, settings):
    """BFF model input has no gender/email/phone keys in any casing (R22.AC2, R22.AC4)"""
    lead, acts = backend.raw("deny_list_case")
    resp = _bff(signed_in, settings, "POST", "/v1/analysis/preview-input",
                {"leadId": lead["_id"], "lead": lead, "activities": acts})
    assert resp.ok, resp.text()
    model_input = resp.json()["input"]
    left = oracle.denied_keys_present(model_input)
    assert left == [], f"Deny-list keys reached the model input: {left}"


@pytest.mark.req("R22.AC1", "NFR4")
def test_bff_model_input_keeps_other_fields(signed_in, backend, settings):
    """All retrieved lead fields except the deny-list reach the model input (Q13)"""
    lead, acts = backend.raw("complete")
    resp = _bff(signed_in, settings, "POST", "/v1/analysis/preview-input",
                {"leadId": lead["_id"], "lead": lead, "activities": acts})
    blob = str(resp.json()["input"])
    for key in ("lead_name", "company", "lead_status", "industry", "title", "rating"):
        assert key in blob, f"{key} missing from model input"


@pytest.mark.security
@pytest.mark.req("R1.AC1", "R23.AC2", "NFR3")
def test_bff_login_proxies_playclay_fields_and_hides_token(app, backend, settings):
    """BFF sends userName/password/appName=PlayClay/channel=Web to Login and never returns the token"""
    app.login()
    log = [r for r in backend.upstream_requests() if r["path"].endswith("/login/v1")]
    assert log, "BFF called PlayClay Login"
    last = log[-1]
    assert last["appName"] == "PlayClay" and last["channel"] == "Web", last
    assert last["userName_present"] and last["password_present"], last
    assert {"userName", "password", "isEncrypted", "appName", "channel"} <= set(last["body_keys"]), last
    resp = app.page.request.post(settings.bff_url + "/v1/auth/login",
                                 data={"userName": settings.credentials()[0], "password": settings.credentials()[1]})
    assert resp.ok and "cognitoToken" not in resp.text(), "Login JSON must not contain the token"


@pytest.mark.security
@pytest.mark.req("NFR11")
def test_bff_rejects_login_values_over_128(app, settings):
    """BFF answers 400 'User name is too long' / 'Password is too long' over 128 characters (NFR11)"""
    req = app.page.request
    r = req.post(settings.bff_url + "/v1/auth/login", data={"userName": "u" * 129, "password": "x"})
    assert r.status == 400 and r.json().get("message") == "User name is too long", r.text()
    r = req.post(settings.bff_url + "/v1/auth/login", data={"userName": "u", "password": "p" * 129})
    assert r.status == 400 and r.json().get("message") == "Password is too long", r.text()


@pytest.mark.req("R23.AC2", "US-12.AC1")
def test_bff_attaches_session_token_to_playclay_calls(signed_in, backend):
    """Leads and Activity calls to PlayClay carry the authorization header from the server session"""
    signed_in.leads.wait_loaded()
    signed_in.details.open_lead(backend.lead_id("complete")).wait_loaded()
    calls = [r for r in backend.upstream_requests() if r["method"] == "GET"]
    assert calls and all(r["authorization_present"] for r in calls)
    assert {r["query"].get("orgId") for r in calls} == {backend.data.org_id}


@pytest.mark.req("R23.AC3", "R3.AC2")
def test_bff_protected_routes_need_session(app, settings):
    """Without the session cookie, /v1/leads and /v1/activity answer 401 and no data (R23.AC3)"""
    req = app.page.request
    for path in ("/v1/leads", "/v1/leads/qa-lead-001", "/v1/activity?leadId=qa-lead-001"):
        r = req.get(settings.bff_url + path)
        assert r.status == 401, f"{path}: {r.status}"
        assert "records" not in r.text()


@pytest.mark.req("US-12.AC1", "R7.AC2")
def test_bff_maps_non_1000_status_to_status_description(signed_in, backend, settings):
    """PlayClay statusCode != 1000 is returned to the SPA with its statusDescription (US-12.AC1)"""
    backend.fault("leads", "business", statusCode=1003, statusDescription="Organization has no access to leads")
    r = _bff(signed_in, settings, "GET", "/v1/leads")
    assert r.status >= 400
    assert r.json().get("statusDescription") == "Organization has no access to leads"


@pytest.mark.req("US-14.AC2", "R21.AC2")
def test_ai_sections_show_error_state_without_bedrock(signed_in, backend):
    """Without Bedrock each AI section shows its own error; Snapshot/Fit/Activity still render (US-14.AC2)"""
    lead, _ = backend.raw("complete")
    signed_in.analysis.open_lead(lead["_id"]).wait_loaded()
    a = signed_in.analysis
    for name in ("AI summary", "Risks and gaps", "Next best action"):
        assert "unavailable" in a.section_text(name).lower(), f"{name}: {a.section_text(name)}"
    assert a.fit_rows() and a.trends() and a.snapshot().get("Status")
