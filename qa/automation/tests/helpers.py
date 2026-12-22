"""Shared test steps (page objects only)."""
from __future__ import annotations

import json

from utils.data_loader import utcnow

AI_HOST_MARKERS = ("bedrock", "amazonaws.com", "anthropic")


def open_analysis(app, backend, scenario: str):
    lead, acts = backend.raw(scenario)
    app.analysis.open_lead(lead["_id"]).wait_loaded()
    return lead, acts


def ai_calls(network) -> list[dict]:
    return network.to("/v1/analysis/")


def ai_request_body(network, section: str) -> dict:
    calls = network.to(f"/v1/analysis/{section}", "POST")
    assert calls, f"SPA did not call /v1/analysis/{section}"
    return json.loads(calls[-1]["body"] or "{}")


def direct_ai_hosts(network) -> list[str]:
    return [r["url"] for r in network.requests if any(m in r["url"].lower() for m in AI_HOST_MARKERS)]


def block_ai_routes(context) -> list[str]:
    """Abort every AI call so rule sections can be shown to work without AI."""
    seen: list[str] = []

    def handler(route, request):
        seen.append(request.url)
        route.abort()
    context.route(lambda url: "/v1/analysis/" in url, handler)
    return seen


def now():
    return utcnow()
