"""Next best action: automation CSV rows TC-087..093, 095, 097..099.

TC-094, 096 moved to manual (BFF->Bedrock payload). Their browser-visible and
BFF-level parts are covered in tests/api/test_bff_contract.py (integration).
"""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone

import pytest

from tests.helpers import ai_request_body, direct_ai_hosts, open_analysis, unknown_source_chips
from utils import csv_cases
from utils import rules_oracle as oracle
from utils.blocked import need_ai
from utils.text import has

LABELS = set(oracle.NEXT_ACTIONS.values())
DECISION_KEY = "playclay:next-action-decision:"  # observed key; design 5.4 says decision:{leadId}
ISO_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$")


def _decision_records(app, lead_id: str) -> list[dict]:
    store = app.storage()["local"]
    out = []
    for k, v in store.items():
        if lead_id in k and "decision" in k.lower():
            try:
                out.append(json.loads(v))
            except (TypeError, ValueError):
                pass
    return out


def _decide(app, backend, button: str, tc: str, decision: str, settings):
    exp = csv_cases.expected(tc)
    need_ai(backend)
    lead, _ = open_analysis(app, backend, "complete")
    a = app.analysis
    label = a.next_action_label()
    assert label in LABELS, f"Suggested step from the fixed list. {exp} | {label}"
    (a.accept_button() if button == "accept" else a.dismiss_button()).click()
    sec = a.section_text("Next best action")
    assert has(sec, "Recorded"), f"Confirmation shown. {exp} | {sec}"
    recs = _decision_records(app, lead["_id"])
    assert recs, f"Stored in browser localStorage. {exp} | {list(app.storage()['local'])}"
    rec = recs[-1]
    action_id = {v: k for k, v in oracle.NEXT_ACTIONS.items()}[label]
    assert rec.get("leadId") == lead["_id"], f"leadId recorded. {exp} | {rec}"
    assert rec.get("decision") == decision, f"decision '{decision}' recorded. {exp} | {rec}"
    assert rec.get("suggestedActionId") == action_id, f"suggestedActionId recorded. {exp} | {rec}"
    assert ISO_UTC.match(str(rec.get("decidedAt", ""))), f"decidedAt ISO-8601 UTC. {exp} | {rec}"
    at = datetime.fromisoformat(rec["decidedAt"].replace("Z", "+00:00"))
    assert abs((datetime.now(timezone.utc) - at).total_seconds()) < 300, "decidedAt is the click time"
    assert "userName" not in rec, f"No userName in the decision record (NFR3, Q-B2). {exp} | {rec}"
    store = str(app.storage())
    assert settings.credentials()[0] not in store, f"User name absent from browser storage (NFR3). {exp}"
    return rec


@pytest.mark.tc("TC-087")
@pytest.mark.req("R18.AC1")
@pytest.mark.defect("DEF-006")
def test_tc_087_sufficient_data_for_nba_suggestion(signed_in, backend, network):
    """Sufficient data for NBA suggestion"""
    exp = csv_cases.expected("TC-087")
    need_ai(backend)
    open_analysis(signed_in, backend, "complete")
    a = signed_in.analysis
    assert a.next_action_label() in LABELS, f"Exactly one step from the fixed list (Q4). {exp}"
    assert a.section("Next best action").locator(".nba-action").count() == 1, exp
    assert a.next_action_reason(), f"Reason shown. {exp}"
    assert a.accept_button().is_visible() and a.dismiss_button().is_visible(), f"Accept/Dismiss present. {exp}"
    chips = a.chips("Next best action")
    assert chips, f"Source citation included. {exp}"
    sent = ai_request_body(network, "next-action")
    bad = unknown_source_chips(chips, sent)
    assert not bad, f"Reason chips name a source field (DEF-006). {exp} | {bad}"


@pytest.mark.tc("TC-088")
@pytest.mark.req("R18.AC2", "R-AI2")
@pytest.mark.defect("DEF-011")
def test_tc_088_insufficient_data_for_nba(signed_in, backend):
    """Insufficient data for NBA"""
    exp = csv_cases.expected("TC-088")
    need_ai(backend)
    open_analysis(signed_in, backend, "minimal")
    a = signed_in.analysis
    assert a.next_action_label() == "", f"No invented step. {exp}"
    assert has(a.section_text("Next best action"), "Not enough data for a next best action."), \
        f"Expected: {exp} | shown: {a.section_text('Next best action')}"


@pytest.mark.tc("TC-089")
@pytest.mark.req("R19.AC1", "R-AI3", "NFR8", "NFR3")
def test_tc_089_accept_next_best_action(signed_in, backend, settings):
    """Accept next best action"""
    _decide(signed_in, backend, "accept", "TC-089", "accept", settings)


@pytest.mark.tc("TC-090")
@pytest.mark.req("R19.AC2", "R-AI3", "NFR8")
def test_tc_090_dismiss_next_best_action(signed_in, backend, settings):
    """Dismiss next best action"""
    _decide(signed_in, backend, "dismiss", "TC-090", "dismiss", settings)


@pytest.mark.tc("TC-091")
@pytest.mark.req("R19.AC3")
def test_tc_091_recording_decision_fails(signed_in, backend):
    """Recording decision fails"""
    exp = csv_cases.expected("TC-091")
    need_ai(backend)
    open_analysis(signed_in, backend, "complete")
    signed_in.page.evaluate(
        """() => { const orig = Storage.prototype.setItem;
                   Storage.prototype.setItem = function (k, v) {
                     if (String(k).includes('decision')) { throw new DOMException('QuotaExceededError'); }
                     return orig.call(this, k, v); }; }""")
    signed_in.analysis.accept_button().click()
    msg = signed_in.analysis.decision_error()
    assert has(msg, "Decision was not recorded"), f"Expected: {exp} | shown: {msg}"


@pytest.mark.tc("TC-092")
@pytest.mark.req("R18.AC1")
def test_tc_092_only_steps_from_fixed_list(signed_in, backend):
    """Only steps from fixed list"""
    exp = csv_cases.expected("TC-092")
    need_ai(backend)
    shown = []
    for scenario in ("complete", "no_owner_stalled", "no_activity", "missing_email_rating", "clean"):
        open_analysis(signed_in, backend, scenario)
        label = signed_in.analysis.next_action_label()
        if label:
            shown.append(label)
            assert label in LABELS, f"{scenario}: '{label}' not in the fixed list. {exp}"
    assert shown, exp


@pytest.mark.tc("TC-093")
@pytest.mark.req("R22.AC1")
def test_tc_093_data_scope_for_ai(signed_in, backend, network):
    """Data scope for AI"""
    exp = csv_cases.expected("TC-093")
    lead, acts = open_analysis(signed_in, backend, "complete")
    sent = ai_request_body(network, "next-action")
    assert sent.get("leadId") == lead["_id"] and sent.get("lead", {}).get("_id") == lead["_id"], \
        f"BFF receives only lead X's data. {exp}"
    ids = {a.get("lead_id") for a in sent.get("activities") or []}
    assert ids <= {lead["_id"]}, f"Activities only for lead X. {exp} | {ids}"
    other_names = {s.raw["record"].get("lead_name") for s in backend.data.org_scenarios()[:40]} - {lead["lead_name"]}
    blob = json.dumps(sent)
    assert not [n for n in other_names if n and n in blob], f"No other lead data in the request. {exp}"


@pytest.mark.tc("TC-095")
@pytest.mark.req("R22.AC3")
def test_tc_095_no_activity_data_for_ai(signed_in, backend, network):
    """No activity data for AI"""
    exp = csv_cases.expected("TC-095")
    backend.fault("activity", "business", statusCode=1500, statusDescription="Activity service failed")
    open_analysis(signed_in, backend, "complete")
    sent = ai_request_body(network, "next-action")
    assert "activities" not in sent, f"AI receives only lead fields (no activities). {exp} | keys {list(sent)}"
    assert has(signed_in.analysis.section_text("Next best action"), "Activity data was missing"), \
        f"Section states missing activity data. {exp}"


@pytest.mark.tc("TC-097")
@pytest.mark.req("R-AI3", "NFR8", "R19.AC1")
def test_tc_097_decision_logged_with_metadata(signed_in, backend, settings):
    """Decision logged with metadata"""
    rec = _decide(signed_in, backend, "accept", "TC-097", "accept", settings)
    assert set(oracle.CONFIG["decision"]["fields"]) <= set(rec), csv_cases.expected("TC-097")


@pytest.mark.tc("TC-098")
@pytest.mark.req("R-AI4", "R-AI6", "R23.AC1")
def test_tc_098_ai_used_for_nba_section(signed_in, backend, network):
    """AI used for NBA section"""
    exp = csv_cases.expected("TC-098")
    open_analysis(signed_in, backend, "complete")
    assert network.to("/v1/analysis/next-action", "POST"), f"BFF POST /v1/analysis/next-action called. {exp}"
    assert not direct_ai_hosts(network), f"No browser->Bedrock calls. {exp}"


@pytest.mark.tc("TC-099")
@pytest.mark.req("NFR8", "R19.AC1")
def test_tc_099_decision_recording_in_browser_storage(signed_in, backend, settings):
    """Decision recording in browser storage"""
    rec = _decide(signed_in, backend, "accept", "TC-099", "accept", settings)
    assert rec["decidedAt"] and rec["leadId"] and "userName" not in rec, csv_cases.expected("TC-099")
