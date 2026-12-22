"""Environment-based settings. No secrets live here; values come from env vars.

QA_MODE      intercept | integration | staging | dev   (default intercept)
APP_URL      URL of the SPA under test (default http://localhost:4200/)
QA_BFF_URL   BFF base URL the SPA was built with (default http://localhost:3000)
QA_USER / QA_PASSWORD   sign-in for the mode (fake servers accept what you set)
QA_FAKE_PLAYCLAY_URL    fake PlayClay admin URL in integration mode
QA_TIMEOUT_WAIT_S       how long timeout tests wait for an error (default 35)
QA_PERF_RUNS            warm-cache loads for the NFR1 check (default 10)
"""
from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

QA_ROOT = Path(__file__).resolve().parents[2]
AUTOMATION = QA_ROOT / "automation"
TEST_DATA = QA_ROOT / "test-data"
GENERATED = TEST_DATA / "generated"
TEST_CASES = QA_ROOT / "test-cases"
REPORTS = QA_ROOT / "reports"
MODES = ("intercept", "integration", "staging", "dev")


def _url(value: str) -> str:
    return value if value.endswith("/") else value + "/"


@dataclass(frozen=True)
class Settings:
    mode: str = field(default_factory=lambda: os.environ.get("QA_MODE", "intercept").strip().lower())
    app_url: str = field(default_factory=lambda: _url(os.environ.get("APP_URL", "http://localhost:4200/")))
    bff_url: str = field(default_factory=lambda: os.environ.get("QA_BFF_URL", "http://localhost:3000").rstrip("/"))
    user: str = field(default_factory=lambda: os.environ.get("QA_USER", ""))
    password: str = field(default_factory=lambda: os.environ.get("QA_PASSWORD", ""))
    fake_playclay_url: str = field(
        default_factory=lambda: os.environ.get("QA_FAKE_PLAYCLAY_URL", "http://localhost:4010").rstrip("/"))
    timeout_wait_s: float = field(default_factory=lambda: float(os.environ.get("QA_TIMEOUT_WAIT_S", "35")))
    perf_runs: int = field(default_factory=lambda: int(os.environ.get("QA_PERF_RUNS", "10")))
    oracle_records: int = field(default_factory=lambda: int(os.environ.get("QA_ORACLE_RECORDS", "5")))

    def __post_init__(self) -> None:
        if self.mode not in MODES:
            raise ValueError(f"QA_MODE must be one of {MODES}, got {self.mode!r}")

    @property
    def simulated_bff(self) -> bool:
        return self.mode in ("intercept", "staging")

    @property
    def real_bff(self) -> bool:
        return self.mode in ("integration", "dev")

    @property
    def is_https(self) -> bool:
        return self.app_url.startswith("https://")

    def credentials(self) -> tuple[str, str]:
        """Sign-in for the mode. Simulated modes fall back to a throwaway value."""
        if self.user and self.password:
            return self.user, self.password
        if self.simulated_bff:
            return "rep.qa@qa-org.example", _ephemeral_password()
        return "", ""


_EPHEMERAL: list[str] = []


def _ephemeral_password() -> str:
    if not _EPHEMERAL:
        _EPHEMERAL.append("qa-" + secrets.token_urlsafe(12))
    return _EPHEMERAL[0]


def get_settings() -> Settings:
    return Settings()
