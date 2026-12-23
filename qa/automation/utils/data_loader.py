"""Load the generated dataset and turn date offsets into timestamps."""
from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any

GENERATED = Path(__file__).resolve().parents[2] / "test-data" / "generated"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def days_ago_at(now: datetime, offset_min: int, seq: int = 0) -> datetime:
    """Timestamp on the UTC date `offset_min // 1440` days before today, early in that day.

    UTC calendar days (Q-B4) then equal the elapsed whole days, so boundary
    scenarios (7 days, 29/31 days, lead age) are exact at any time of day.
    """
    midnight = now.astimezone(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    ts = midnight - timedelta(days=offset_min // (24 * 60)) + timedelta(minutes=1, seconds=seq)
    return min(ts, now - timedelta(seconds=1)) if offset_min >= 0 else ts


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


@dataclass
class Scenario:
    name: str
    raw: dict

    @property
    def lead_id(self) -> str:
        return self.raw["record"]["_id"]

    def lead(self, now: datetime | None = None, patch: dict | None = None) -> dict:
        now = now or utcnow()
        rec = json.loads(json.dumps(self.raw["record"]))
        rec["created_date"] = iso(days_ago_at(now, self.raw["created_offset_min"]))
        rec.update(patch or {})
        return rec

    def activities(self, now: datetime | None = None, extra: list[dict] | None = None) -> list[dict]:
        """extra = [{"activity_type", "at" (ISO)}] added at run time (NFR2 tests)."""
        now = now or utcnow()
        out = []
        owner = self.raw["record"].get("owner") or []
        for i, a in enumerate(self.raw["activities"] + [], start=1):
            out.append({
                "_id": f"{self.lead_id}-act-{i:03d}",
                "activity_type": a["activity_type"],
                "description": a["description"],
                "status": a["status"],
                "is_closed": a["status"] == "Completed",
                "is_active": a["status"] != "Completed",
                "start_date": iso(days_ago_at(now, a["offset_min"], i)),
                "lead_id": self.lead_id,
                "org_id": self.raw["record"].get("org_id"),
                "owner": owner,
            })
        for j, e in enumerate(extra or [], start=1):
            out.append({"_id": f"{self.lead_id}-new-{j:03d}", "activity_type": e["activity_type"],
                        "description": "Added during the test", "status": "Completed", "is_closed": True,
                        "is_active": False, "start_date": e["at"], "lead_id": self.lead_id,
                        "org_id": self.raw["record"].get("org_id"), "owner": owner})
        return out


class Dataset:
    def __init__(self, data: dict):
        self.data = data
        self.org_id: str = data["org_id"]
        self.other_org_id: str = data["other_org_id"]
        self._by_name: dict[str, Scenario] = {}
        self._by_id: dict[str, Scenario] = {}
        for raw in data["leads"]:
            sc = Scenario(raw["scenario"], raw)
            if raw["scenario"] != "filler":
                self._by_name[raw["scenario"]] = sc
            self._by_id[sc.lead_id] = sc

    def scenario(self, name: str) -> Scenario:
        return self._by_name[name]

    def by_id(self, lead_id: str) -> Scenario | None:
        return self._by_id.get(lead_id)

    def org_scenarios(self, org_id: str | None = None) -> list[Scenario]:
        org_id = org_id or self.org_id
        return [s for s in self._by_id.values() if s.raw["record"].get("org_id") == org_id]

    def org_leads(self, now: datetime | None = None, org_id: str | None = None) -> list[dict]:
        now = now or utcnow()
        return [s.lead(now) for s in self.org_scenarios(org_id)]


@lru_cache(maxsize=1)
def load_dataset() -> Dataset:
    path = GENERATED / "dataset.json"
    if not path.exists():
        raise FileNotFoundError("Run `python test-data/gen_test_data.py` first (dataset.json missing)")
    return Dataset(json.loads(path.read_text(encoding="utf-8")))


def envelope(records: list[Any], total: int | None = None, code: int = 1000, desc: str = "Success") -> dict:
    env: dict[str, Any] = {"statusCode": code, "statusDescription": desc, "records": records}
    if total is not None:
        env["total"] = total
    return env
