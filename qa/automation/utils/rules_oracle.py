"""QA's own implementation of the business rules (independent oracle).

Every rule comes from requirements.md / design.md and the confirmed Step 0
rulings, via test-data/qa_config.json. Nothing here is copied from the
application code. Values that are TBD raise Blocked.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any, Iterable

CONFIG_PATH = Path(__file__).resolve().parents[2] / "test-data" / "qa_config.json"
CONFIG: dict[str, Any] = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
DAY_SECONDS = 24 * 60 * 60


class Blocked(Exception):
    """A rule value is TBD in the requirements."""


def _text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, list):
        return ", ".join(_text(v) for v in value if _text(v))
    return str(value).strip()


def first_value(record: dict, keys: Iterable[str]) -> str:
    for key in keys:
        value = _text(record.get(key))
        if value:
            return value
    return ""


def parse_instant(value: Any) -> datetime | None:
    raw = _text(value)
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def owner_name(record: dict) -> str:
    owners = record.get("owner")
    if isinstance(owners, list):
        names = [_text(o.get("owner_name")) for o in owners if isinstance(o, dict)]
        joined = ", ".join(n for n in names if n)
        if joined:
            return joined
    return _text(record.get("ownerName"))


# ---------------------------------------------------------------- R12 Snapshot
@dataclass
class Completeness:
    percent: int
    missing: list[str]
    filled: int
    total: int


def completeness(lead: dict) -> Completeness:
    fields = CONFIG["completeness"]["fields"]
    missing = [f["label"] for f in fields if not first_value(lead, f["keys"])]
    filled = len(fields) - len(missing)
    pct = int((Decimal(filled * 100) / Decimal(len(fields))).to_integral_value(ROUND_HALF_UP))
    return Completeness(pct, missing, filled, len(fields))


def utc_days_between(earlier: datetime, later: datetime) -> int:
    """UTC calendar-day difference later - earlier (Q-B4)."""
    return (later.astimezone(timezone.utc).date() - earlier.astimezone(timezone.utc).date()).days


def lead_age_days(lead: dict, now: datetime) -> int | None:
    created = parse_instant(lead.get("created_date"))
    if created is None:
        return None
    return max(0, utc_days_between(created, now))


# ---------------------------------------------------------------- R13 Fit
@dataclass
class CriterionResult:
    id: str
    label: str
    value: str
    result: str  # Match | Partial | No match | Missing
    weight: float
    points: float | None


@dataclass
class FitResult:
    criteria: list[CriterionResult]
    score: float | None
    band: str | None
    band_known: bool
    not_available: list[str] = field(default_factory=list)
    unlisted: list[str] = field(default_factory=list)


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", s.strip()).lower()


def classify(value: str, crit: dict) -> str:
    v = _norm(value)
    for result, key in (("Match", "match"), ("Partial", "partial"), ("No match", "no_match")):
        if v in {_norm(x) for x in crit[key]}:
            return result
    unlisted = CONFIG["icp"].get("unlisted_value_result")
    return unlisted or "Unlisted"  # Q-B3: a filled value outside the lists is No match


def round_half_up(value: float, decimals: int) -> float:
    q = Decimal(1).scaleb(-decimals)
    return float(Decimal(str(value)).quantize(q, ROUND_HALF_UP))


def fit(lead: dict) -> FitResult:
    icp = CONFIG["icp"]
    values = icp["values"]
    out: list[CriterionResult] = []
    earned = 0.0
    possible = 0.0
    for crit in icp["criteria"]:
        value = first_value(lead, crit["keys"])
        if not value:
            out.append(CriterionResult(crit["id"], crit["label"], "", icp["missing_label"], crit["weight"], None))
            continue
        result = classify(value, crit)
        if result == "Unlisted":
            out.append(CriterionResult(crit["id"], crit["label"], value, result, crit["weight"], None))
            continue
        pts = crit["weight"] * values[result]
        earned += pts
        possible += crit["weight"]
        out.append(CriterionResult(crit["id"], crit["label"], value, result, crit["weight"], pts))
    unlisted = [c.label for c in out if c.result == "Unlisted"]
    score = None if possible == 0 or unlisted else round_half_up(earned / possible * 100, icp["score_decimals"])
    band, known = None, False
    if score is not None:
        for b in icp["bands"]:
            if score >= b["min"]:
                band, known = b["label"], b["label"] is not None
                break
    return FitResult(out, score, band, known, list(icp["not_available"]), unlisted)


# ---------------------------------------------------------------- R14/R15 Activity
CHANNELS: dict[str, list[str]] = CONFIG["activity"]["channels"]


def channel_of(activity: dict) -> str | None:
    t = _text(activity.get("activity_type")).lower()
    for channel, types in CHANNELS.items():
        if t in types:
            return channel
    return None


def activity_instant(activity: dict) -> datetime | None:
    date = _text(activity.get("start_date"))
    time = _text(activity.get("start_time"))
    if date and time and len(date) >= 10 and "T" not in date:
        return parse_instant(f"{date[:10]}T{time}:00+00:00")
    return parse_instant(date)


def activity_counts(activities: list[dict], now: datetime, cumulative: bool | None = None
                    ) -> dict[str, dict[int, int | None]]:
    """Counts per channel and window.

    The 0-30 day window is the same under every reading. Whether 60 and 90
    are cumulative (0-60, 0-90) or separate bands (31-60, 61-90) is TBD (O-1);
    their values are None unless `cumulative` is given explicitly or the
    config is ruled. Activities in the future are not counted (requirement
    silent; scenarios avoid them).
    """
    rule = CONFIG["activity"]["windows_cumulative"] if cumulative is None else cumulative
    windows = CONFIG["activity"]["windows_days"]
    counts: dict[str, dict[int, int | None]] = {ch: {w: 0 for w in windows} for ch in CHANNELS}
    for a in activities:
        ch = channel_of(a)
        at = activity_instant(a)
        if ch is None or at is None:
            continue
        age = utc_days_between(at, now)  # Q-B4: UTC calendar days
        if age < 0:
            continue
        lower = -1
        for w in windows:
            upper = w
            separate_bands = rule is False
            in_window = (lower < age <= upper) if separate_bands else (age <= upper)
            if in_window:
                counts[ch][w] += 1  # type: ignore[operator]
            lower = upper
    if rule is None:
        for ch in counts:
            for w in windows[1:]:
                counts[ch][w] = None
    return counts


def window_rule_or_block() -> bool:
    rule = CONFIG["activity"]["windows_cumulative"]
    if rule is None:
        raise Blocked("30/60/90 window rule (cumulative or separate bands) is not defined in R14 (O-1, owner: BA)")
    return bool(rule)


def has_any_activity(activities: list[dict]) -> bool:
    return len(activities) > 0


# ---------------------------------------------------------------- R17 Risks
def days_since_last_activity(activities: list[dict], now: datetime) -> int | None:
    instants = [i for i in (activity_instant(a) for a in activities) if i is not None]
    if not instants:
        return None
    last = max(instants)
    return utc_days_between(last, now)


def is_stalled(activities: list[dict], now: datetime) -> bool | None:
    """True/False when activity exists; None when there is no activity (R17.AC3)."""
    days = days_since_last_activity(activities, now)
    if days is None:
        return None
    return days >= CONFIG["risks"]["stalled_days"]


def normalize_email(v: Any) -> str:
    return _text(v).lower()


def normalize_phone(v: Any) -> str:
    return re.sub(r"\D", "", _text(v))


def duplicates_of(lead: dict, org_leads: list[dict]) -> list[str] | None:
    """Q3 path 2. None = heuristic not applicable (R17.AC5)."""
    if "is_duplicate" in lead and lead["is_duplicate"] not in (None, ""):
        return ["is_duplicate"] if str(lead["is_duplicate"]).lower() in ("true", "1", "yes") else []
    email, phone = normalize_email(lead.get("email")), normalize_phone(lead.get("phone"))
    if not email or not phone:
        return None
    lid = lead.get("_id")
    return [
        o.get("_id") for o in org_leads
        if o.get("_id") != lid and o.get("org_id", lead.get("org_id")) == lead.get("org_id")
        and normalize_email(o.get("email")) == email and normalize_phone(o.get("phone")) == phone
    ]


def missing_contact_fields(lead: dict) -> list[str]:
    checks = [("Email", ["email"]), ("Phone", ["phone"]), ("Company", ["company"]), ("Title", ["title", "designation"])]
    return [label for label, keys in checks if not first_value(lead, keys)]


# ---------------------------------------------------------------- AI rules
def word_count(text: str) -> int:
    return len([w for w in re.split(r"\s+", text.strip()) if w])


def denied_keys_present(payload: Any) -> list[str]:
    """Deny-list keys (any casing, nested) still present in a payload (R22.AC4)."""
    denied = {k.lower() for k in CONFIG["ai"]["deny_list"]}
    found: list[str] = []

    def walk(node: Any, path: str) -> None:
        if isinstance(node, dict):
            for k, v in node.items():
                p = f"{path}.{k}" if path else k
                if str(k).lower() in denied:
                    found.append(p)
                walk(v, p)
        elif isinstance(node, list):
            for i, v in enumerate(node):
                walk(v, f"{path}[{i}]")

    walk(payload, "")
    return found


NEXT_ACTIONS: dict[str, str] = CONFIG["ai"]["next_actions"]


def require(value: Any, what: str, owner: str) -> Any:
    if value is None:
        raise Blocked(f"{what} is TBD ({owner})")
    return value
