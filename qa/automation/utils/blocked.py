"""Skip helpers with the agreed message format."""
from __future__ import annotations

import pytest

from utils.rules_oracle import Blocked


def blocked(reason: str, owner: str) -> None:
    pytest.skip(f"BLOCKED: {reason} (owner: {owner})")


def need_ai(backend) -> None:
    if not backend.ai_content:
        blocked("AI output needs Amazon Bedrock access on the BFF", "developers")


def need_simulated_bff(backend, why: str) -> None:
    if not backend.simulated:
        pytest.skip(f"N/A in {backend.mode} mode: {why}")


def oracle_or_block(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except Blocked as exc:  # TBD value in the requirements
        pytest.skip(f"BLOCKED: {exc}")
