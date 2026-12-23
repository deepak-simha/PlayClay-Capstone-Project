"""Small text helpers for assertions."""
from __future__ import annotations

import re

PLACEHOLDERS = ("unknown", "n/a", "lorem", "john doe", "placeholder", "tbd", "undefined", "null", "none")


def norm(s: str | None) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip()


def has(text: str | None, needle: str) -> bool:
    return norm(needle).lower() in norm(text).lower()


def blank_or_not_available(value: str | None) -> bool:
    v = norm(value).lower()
    return v in ("", "not available", "-", "—")


def looks_invented(value: str | None) -> bool:
    v = norm(value).lower()
    return v in PLACEHOLDERS


def percent(text: str | None) -> float | None:
    m = re.search(r"(-?\d+(?:\.\d+)?)\s*%", text or "")
    return float(m.group(1)) if m else None


def first_int(text: str | None) -> int | None:
    m = re.search(r"-?\d+", text or "")
    return int(m.group(0)) if m else None
