"""Deterministic stand-in for the BFF AI routes (intercept and staging modes).

It answers in the BFF contract shape (`{status: ok, data}`) and uses only
what the SPA sent in the request body, after removing the deny-list keys.
This keeps the double honest: if the SPA does not send a fact (for example
duplicate matches), the fake cannot "know" it either.

It is a test double, not an oracle. Tests that need real model behaviour
are BLOCKED until Bedrock is available (owner: developers).
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from utils import rules_oracle as oracle

DENIED = {k.lower() for k in oracle.CONFIG["ai"]["deny_list"]} | {"mobile"}


def strip_denied(node: Any) -> Any:
    if isinstance(node, dict):
        return {k: strip_denied(v) for k, v in node.items() if str(k).lower() not in DENIED}
    if isinstance(node, list):
        return [strip_denied(v) for v in node]
    return node


def _v(lead: dict, *keys: str) -> str:
    return oracle.first_value(lead, keys)


def summary(body: dict, now: datetime | None = None) -> dict:
    lead = strip_denied(body.get("lead") or {})
    acts = strip_denied(body.get("activities") or [])
    st: list[dict] = []
    name, status = _v(lead, "lead_name"), _v(lead, "lead_status")
    if name and status:
        st.append({"text": f"{name} is marked {status}.", "sourceRefs": ["lead_name", "lead_status"]})
    if _v(lead, "company"):
        st.append({"text": f"The lead works at {_v(lead, 'company')}.", "sourceRefs": ["company"]})
    if _v(lead, "enquiry_source", "lead_source"):
        st.append({"text": f"Source is {_v(lead, 'enquiry_source', 'lead_source')}.", "sourceRefs": ["enquiry_source"]})
    if oracle.owner_name(lead):
        st.append({"text": f"Owner is {oracle.owner_name(lead)}.", "sourceRefs": ["owner"]})
    if acts:
        st.append({"text": f"{len(acts)} activities are recorded.", "sourceRefs": ["activities"]})
    if len(st) < 2:
        return {"enoughData": False, "statements": [], "wordCount": 0}
    words = sum(oracle.word_count(s["text"]) for s in st)
    return {"enoughData": True, "statements": st, "wordCount": words}


def risks(body: dict, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    lead = strip_denied(body.get("lead") or {})
    out: list[dict] = []
    if not oracle.owner_name(lead):
        out.append({"id": "no_owner", "text": "No owner is assigned to this lead.", "sourceRefs": ["owner"]})
    if "activities" in body:
        acts = body.get("activities") or []
        if not acts:
            out.append({"id": "no_activity", "text": "No activity is recorded for this lead, so engagement "
                        "cannot be judged from the data.", "sourceRefs": ["activities"]})
        else:
            days = oracle.days_since_last_activity(acts, now)
            if days is not None and days >= oracle.CONFIG["risks"]["stalled_days"]:
                out.append({"id": "stalled", "text": f"Stalled engagement: last activity {days} days ago.",
                            "sourceRefs": ["start_date"]})
    hints = (body.get("options") or {}).get("computedHints") or {}
    seen = [(label, keys[0]) for label, keys in (("Company", ["company"]), ("Title", ["title", "designation"]),
                                                 ("Industry", ["industry"]), ("Rating", ["rating"]))
            if not oracle.first_value(lead, keys)]
    names = list(hints.get("missingFields") or []) + [label for label, _ in seen]
    refs = list(hints.get("missingFieldKeys") or []) + [key for _, key in seen]
    if names and _v(lead, "lead_name"):
        out.append({"id": "missing_data", "text": "Missing data: " + ", ".join(dict.fromkeys(names)) + ".",
                    "sourceRefs": list(dict.fromkeys(refs))})
    if hints.get("possibleDuplicate") or hints.get("isDuplicateFlag"):
        ids = ", ".join(hints.get("matchedLeadIds") or [])
        out.append({"id": "possible_duplicate", "text": f"Possible duplicate of {ids}.",
                    "sourceRefs": list(hints.get("duplicateSourceFields") or ["email", "phone"])})
    return {"risks": out, "noneFound": not out}


def next_action(body: dict, now: datetime | None = None) -> dict:
    lead = strip_denied(body.get("lead") or {})
    filled = [k for k, v in lead.items() if k not in ("_id", "org_id") and oracle.first_value(lead, [k])]
    if len(filled) < 3:
        return {"enoughData": False, "actionId": None, "actionLabel": None, "reason": None}
    if not oracle.owner_name(lead) or not _v(lead, "rating"):
        aid, ref = "qualify_gather_fields", "rating"
    elif "activities" in body and not body.get("activities"):
        aid, ref = "schedule_first_call", "activities"
    else:
        aid, ref = "schedule_first_call", "lead_status"
    return {"enoughData": True, "actionId": aid, "actionLabel": oracle.NEXT_ACTIONS[aid],
            "reason": {"text": f"Based on {ref} in the lead data.", "sourceRefs": [ref]}}


HANDLERS = {"summary": summary, "risks": risks, "next-action": next_action}
