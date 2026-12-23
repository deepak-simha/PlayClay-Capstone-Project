"""AI summary: automation CSV rows TC-070, 072, 075, 077.

TC-071, 073, 074, 076 moved to manual (BFF validator / semantic AI text).
In intercept/staging the AI answer comes from the QA fake (backends/fake_ai.py),
so these tests check what the SPA sends and how it renders the BFF answer.
Real model behaviour is BLOCKED until Bedrock is available (owner: developers).
"""
from __future__ import annotations

import pytest

from tests.helpers import ai_request_body, direct_ai_hosts, open_analysis, unknown_source_chips
from utils import csv_cases
from utils import rules_oracle as oracle
from utils.blocked import need_ai
from utils.text import has


@pytest.mark.tc("TC-070")
@pytest.mark.req("R16.AC1", "R-AI6")
def test_tc_070_sufficient_lead_data_for_ai_summary(signed_in, backend, network):
    """Sufficient lead data for AI summary"""
    exp = csv_cases.expected("TC-070")
    need_ai(backend)
    open_analysis(signed_in, backend, "complete")
    assert network.to("/v1/analysis/summary", "POST"), f"BFF called for AI generation (R-AI6). {exp}"
    statements = signed_in.analysis.statements("AI summary")
    assert statements, f"Summary shown. {exp}"
    words = sum(oracle.word_count(t) for t, _ in statements)
    assert words <= oracle.CONFIG["ai"]["summary_max_words"], f"Summary <=120 words. {exp} | {words}"
    assert all(chips >= 1 for _, chips in statements), f"Every statement links to a source. {exp}"


@pytest.mark.tc("TC-072")
@pytest.mark.req("R16.AC3", "R-AI2")
@pytest.mark.defect("DEF-011")
def test_tc_072_insufficient_data_for_summary(signed_in, backend):
    """Insufficient data for summary"""
    exp = csv_cases.expected("TC-072")
    need_ai(backend)
    open_analysis(signed_in, backend, "minimal")
    a = signed_in.analysis
    assert a.statements("AI summary") == [], f"No inferred facts. {exp}"
    assert has(a.section_text("AI summary"), "Not enough data for an AI summary."), \
        f"Expected: {exp} | shown: {a.section_text('AI summary')}"


@pytest.mark.tc("TC-075")
@pytest.mark.req("R-AI1", "R16.AC1")
def test_tc_075_all_statements_grounded(signed_in, backend, network):
    """All statements grounded"""
    exp = csv_cases.expected("TC-075")
    need_ai(backend)
    open_analysis(signed_in, backend, "complete")
    statements = signed_in.analysis.statements("AI summary")
    assert statements and all(chips >= 1 for _, chips in statements), f"Every claim cites a source. {exp}"
    sent = ai_request_body(network, "summary")
    assert sent.get("leadId") and sent.get("lead"), f"Sources come from the lead data sent. {exp}"
    bad = unknown_source_chips(signed_in.analysis.chips("AI summary"), sent)
    assert not bad, f"Chips must name a field or record of the lead data (DEF-006). {exp} | {bad}"


@pytest.mark.tc("TC-077")
@pytest.mark.req("R-AI4", "R-AI6", "R23.AC1")
def test_tc_077_ai_used_for_summary_section(signed_in, backend, network):
    """AI used for summary section"""
    exp = csv_cases.expected("TC-077")
    open_analysis(signed_in, backend, "complete")
    assert network.to("/v1/analysis/summary", "POST"), f"BFF POST /v1/analysis/summary called. {exp}"
    assert not direct_ai_hosts(network), f"No browser->Bedrock calls. {exp}"
    if backend.ai_content:
        assert signed_in.analysis.statements("AI summary"), f"AI section generated. {exp}"
    else:
        assert signed_in.analysis.section_empty("AI summary"), "Without Bedrock the section shows its error state"
