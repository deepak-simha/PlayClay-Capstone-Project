"""Read the user's test-case CSVs (column mapping: qa-analysis.md section 7.1)."""
from __future__ import annotations

import csv
import re
from functools import lru_cache
from pathlib import Path

CASES = Path(__file__).resolve().parents[2] / "test-cases"
AUTOMATION_CSV = CASES / "automation-test-cases.csv"
MANUAL_CSV = CASES / "manual-test-cases.csv"

# Rows moved from automation to manual (Step 0 decision D3, qa-analysis.md 7.3).
MOVED_TO_MANUAL: dict[str, str] = {
    "TC-071": "Validator runs inside the BFF; browser sees only the validated result",
    "TC-073": "120-word limit is enforced inside the BFF validator",
    "TC-074": "Over-limit handling is inside the BFF validator",
    "TC-076": "Expected result is a semantic judgement on AI text",
    "TC-094": "BFF->Bedrock payload is not visible to the browser",
    "TC-096": "BFF->Bedrock payload is not visible to the browser",
    "TC-107": "BFF->Bedrock payload is not visible to the browser",
    "TC-108": "BFF->Bedrock payload is not visible to the browser",
    "TC-131": "BFF->PlayClay login body and server session are not visible to the browser",
    "TC-157": "Build, secret scan and code review; not a UI test",
}


def _read(path: Path) -> list[dict[str, str]]:
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


@lru_cache(maxsize=1)
def automation_rows() -> dict[str, dict[str, str]]:
    return {r["Test Case ID"]: r for r in _read(AUTOMATION_CSV)}


@lru_cache(maxsize=1)
def manual_rows() -> dict[str, dict[str, str]]:
    return {r["Manual TC ID"]: r for r in _read(MANUAL_CSV)}


def case(tc_id: str) -> dict[str, str]:
    return automation_rows()[tc_id]


def expected(tc_id: str) -> str:
    """CSV Expected Result on one line, used in assertion messages."""
    return re.sub(r"\s+", " ", case(tc_id)["Expected Result"]).strip()


def title(tc_id: str) -> str:
    return case(tc_id)["Test Scenario"]


def requirement_tokens(text: str) -> list[str]:
    return re.findall(r"US-\d+\.AC\d+|R-AI\d|R\d+\.AC\d+|NFR\d+|R\d+", text or "")


def manual_refs(row: dict[str, str]) -> list[str]:
    return [x.strip() for x in re.split(r"[/,]", row.get("Master TC Ref", "")) if x.strip()]
