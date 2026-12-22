"""Pipeline and repository review (NFR9 'Verified by: Pipeline review', US-11.AC1, US-13.AC1).

Static checks of the developers' files; nothing is changed. They run in every mode.
"""
from __future__ import annotations

import re
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[4]
CI = REPO / ".github" / "workflows" / "ci-cd.yml"


def _ci() -> str:
    if not CI.exists():
        pytest.skip("BLOCKED: .github/workflows/ci-cd.yml not found (owner: developers)")
    return CI.read_text(encoding="utf-8")


@pytest.mark.req("US-11.AC1", "NFR9")
def test_ci_builds_angular_app_for_staging_only():
    """CI builds the Angular 19 app and deploys to staging only (US-11.AC1, NFR9)"""
    ci = _ci()
    assert re.search(r"ng build --configuration=staging", ci), "Staging build step"
    pkg = (REPO / "playclay-app" / "package.json").read_text(encoding="utf-8")
    assert re.search(r'"@angular/core":\s*"\^?19\.', pkg), "Angular 19"
    envs = re.findall(r"environment:\s*\n\s*name:\s*(\S+)", ci)
    assert envs and all(e == "staging" for e in envs), f"Deploy environments must be staging only: {envs}"
    assert "production" not in " ".join(envs).lower()


@pytest.mark.security
@pytest.mark.req("US-13.AC1", "NFR3", "NFR4")
def test_pr_gates_include_secret_scan_and_deny_list_tests():
    """PR pipeline runs a secret scan and BFF deny-list tests (US-13.AC1)"""
    ci = _ci()
    assert "pull_request" in ci and "security-scan.mjs" in ci, "Secret scan runs on pull requests"
    assert (REPO / "capstone-bff" / "tests" / "deny-list.test.ts").exists(), "Deny-list unit tests exist"
    assert re.search(r"working-directory:\s*capstone-bff[\s\S]*npm test", ci), "BFF tests run in CI"


@pytest.mark.security
@pytest.mark.req("NFR3")
def test_spa_source_has_no_aws_keys_or_playclay_urls():
    """No AWS keys or PlayClay endpoints in the Angular source or environments (NFR3, R23)"""
    hits = []
    for f in (REPO / "playclay-app" / "src").rglob("*.ts"):
        text = f.read_text(encoding="utf-8", errors="ignore")
        if re.search(r"AKIA[0-9A-Z]{16}|aws_secret_access_key|devfocal\.net|execute-api\.", text, re.I):
            hits.append(str(f.relative_to(REPO)))
    assert hits == [], f"Secrets or PlayClay endpoints in SPA source: {hits}"


@pytest.mark.req("NFR6")
def test_nfr6_availability():
    """NFR6 availability has no requirement yet"""
    pytest.skip("BLOCKED: NFR6 availability is 'to be defined' (Q9) (owner: PO / tech lead)")
