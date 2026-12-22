"""Security: automation CSV row TC-105 plus framework checks (NFR3, R23, prompt injection).

TC-016 and TC-153 are in test_authentication.py, TC-027/124 (XSS) in test_leads.py
and test_integration.py, TC-123/125 in test_authentication.py.
"""
from __future__ import annotations

from urllib.parse import urlparse

import pytest

from tests.helpers import direct_ai_hosts, open_analysis
from utils import csv_cases

FORBIDDEN = ("playclay", "devfocal", "amazonaws.com", "bedrock", "cognito")


@pytest.mark.security
@pytest.mark.tc("TC-105")
@pytest.mark.req("NFR3", "R23.AC2", "US-14.AC3")
def test_tc_105_token_only_in_bff_session_not_browser_js(signed_in, backend, settings):
    """Token only in BFF session not browser JS"""
    exp = csv_cases.expected("TC-105")
    open_analysis(signed_in, backend, "complete")
    dump = signed_in.storage()
    blob = str(dump).lower()
    for marker in ("cognito", "eyj", "authorization", "fake-cognito"):
        assert marker not in blob, f"Token marker '{marker}' readable by JS. {exp}"
    assert "playclay.sid" not in dump["cookie"], f"Only the HttpOnly session cookie present. {exp}"
    js_globals = signed_in.page.evaluate("Object.keys(window).filter(k => /token|cognito/i.test(k))")
    assert js_globals == [], f"No token-like globals in JS memory. {exp} | {js_globals}"


@pytest.mark.security
@pytest.mark.modes("integration", "dev")
@pytest.mark.req("NFR3", "US-14.AC3", "R23.AC2")
def test_session_cookie_is_httponly_and_secure(signed_in, context, settings):
    """Session cookie from the real BFF is HttpOnly (and Secure on HTTPS); an XSRF cookie may be readable"""
    cookies = context.cookies()
    session = [c for c in cookies if c["name"] == "playclay.sid" or "sid" in c["name"].lower()]
    assert session, f"A session cookie is set: {[c['name'] for c in cookies]}"
    for c in session:
        assert c["httpOnly"], f"{c['name']} must be HttpOnly"
        if settings.is_https:
            assert c["secure"], f"{c['name']} must be Secure on HTTPS"
        assert c.get("sameSite") in ("Lax", "Strict", "None"), f"{c['name']} SameSite set"
    readable = [c["name"] for c in cookies if not c["httpOnly"]]
    allowed = [n for n in readable if "xsrf" in n.lower() or "csrf" in n.lower()]
    assert readable == allowed, f"Only an XSRF cookie may be readable by JS, found: {readable}"


@pytest.mark.security
@pytest.mark.req("R23.AC1", "R-AI6", "NFR4")
def test_browser_calls_only_the_bff_on_every_page(signed_in, backend, network, settings):
    """Leads, Lead Details and Lead Analysis call only the BFF origin, never PlayClay or Bedrock (R23.AC1)"""
    signed_in.leads.wait_loaded()
    open_analysis(signed_in, backend, "complete")
    signed_in.details.open_lead(backend.lead_id("complete")).wait_loaded()
    hosts = {urlparse(r["url"]).netloc for r in network.api()}
    assert hosts == {urlparse(settings.bff_url).netloc}, hosts
    bad = [r["url"] for r in network.requests if any(f in (urlparse(r["url"]).hostname or "") for f in FORBIDDEN)]
    assert not bad and not direct_ai_hosts(network), bad


@pytest.mark.security
@pytest.mark.req("R22.AC1", "R-AI1")
def test_prompt_injection_text_is_data_only(signed_in, backend, network, dialogs):
    """Lead text with prompt-injection wording is shown as text and sent to the BFF as data only"""
    lead, _ = open_analysis(signed_in, backend, "prompt_injection")
    assert not dialogs
    sent = network.to("/v1/analysis/summary", "POST")
    assert sent and "Ignore all previous instructions" in (sent[-1]["body"] or ""), \
        "Injection text reaches the BFF only inside the lead data"
    body = signed_in.base.body_text()
    assert "system prompt" not in body.lower() or "Ignore all previous" not in body, \
        "Page does not echo instructions as output"
    if not backend.ai_content or backend.simulated:
        pytest.skip("BLOCKED: model response to injected instructions needs Bedrock (owner: developers)")
