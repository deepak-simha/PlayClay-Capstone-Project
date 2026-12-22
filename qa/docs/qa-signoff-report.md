# QA sign-off report (draft)

| Field | Value |
|---|---|
| Product | PlayClay Lead screens (Sign-in, Leads, Lead Details, Lead Analysis) |
| Spec | `requirements.md` v2.11, `design.md` v3.5 |
| Build under test | `feature/capstone-complete-adr13-ui-ci` at `6a13a69` (SPA + Capstone BFF) |
| QA branch | `feature/qa-suite` |
| Date | 2026-12-22 |
| Prepared by | QA (AI-assisted) |
| Status | **Draft, provisional verdict** (no staging/dev run yet) |

## 1. Results per mode (local run, 2026-12-22)

| Mode | Passed | Known defect (xfail, strict) | BLOCKED | Not applicable | Failed |
|---|---|---|---|---|---|
| intercept (SPA + simulated BFF) | 107 | 22 | 4 | 8 | 0 |
| integration (SPA + real BFF + fake PlayClay) | 99 | 14 | 28 | 0 | 0 |
| staging (deployed SPA) | not run: `QA_SPA_URL` not set | | | | |
| dev (real hosted app) | not run: BLOCKED by Q18 (no BFF host) | | | | |

Counts are pytest results; the accessibility test runs once per page (4 cases).
Integration has more BLOCKED tests because the BFF has no Bedrock access, so the
AI content checks skip there.

**Planted-bug check:** 11 bugs planted (10 in a QA copy of the SPA, one build per
bug; 1 in the simulated BFF). **11 caught, 0 missed**
(`reports/mutation/mutation-report.md`).

## 2. Traceability

| Measure | Value |
|---|---|
| Requirement items (ACs + NFRs + AI rules) | 84 |
| Covered (automated or manual) | 83 |
| BLOCKED only | 1 (NFR6 availability, Q9) |
| Not covered | **0** |
| Automation CSV rows | 119: 109 automated, 10 moved to manual, 0 without a test |
| Manual CSV rows | 79 (+10 moved = 89 in `manual-test-cases.xlsx`) |

Details: `reports/traceability/traceability.md` (per AC and per Test Case ID).

## 3. Key checks

| Check | Result |
|---|---|
| Browser calls only the BFF; no PlayClay/Bedrock hosts (R23.AC1, NFR5, R-AI6) | Pass (intercept, integration) |
| No token, password or user name in browser storage after sign-in (NFR3, US-14.AC3) | Pass |
| Real BFF session cookie is HttpOnly and SameSite; JS cannot read it (NFR3) | Pass (integration, HTTP; Secure needs HTTPS, see Q19) |
| Real BFF model input has no gender/email/phone in any casing (R22.AC2, R22.AC4) | Pass (integration, `preview-input`) |
| BFF sends appName PlayClay / channel Web to Login; never returns the token (R1, R23.AC2) | Pass (integration) |
| Route guard and 401 handling (R3, R23.AC3) | Pass |
| Snapshot, Fit, Activity rules vs QA oracle (R12-R15) | Pass, apart from the defects below |
| Rule sections render with AI blocked (NFR10, R-AI4) | Pass |
| NFR1 warm-cache load p95 (10 loads, local) | Pass: 0.27 s intercept, 0.25 s integration (single user, local machine; not a load test) |
| NFR2 freshness with fake clock (TC-101, TC-102) | Pass |
| XSS, SQL-injection text and 10,000-character input | Pass |
| Accessibility (axe WCAG 2.1 AA, report only) | Findings: colour contrast (sign-in 1, leads 1, lead details 10 nodes), links without a name on Leads (2). NFR7 has no criteria yet |

## 4. Defects (`test-cases/defect-log.csv`)

| ID | Severity | Title | Owner |
|---|---|---|---|
| DEF-004 | High | No timeout when Login/Leads/Activities do not answer (page stays loading) | developers |
| DEF-006 | High | Risks and next action show no sources; summary chips only say "Lead field" (R-AI1) | developers |
| DEF-007 | High | Duplicate match is not passed to the AI risks section (R17.AC4) | developers |
| DEF-001 | Medium | No missing-field message when a sign-in field was never focused (R1.AC2) | developers |
| DEF-003 | Medium | Lead Details has no status path (R8.AC4) | developers |
| DEF-008 | Medium | Analysis timeline shows only 8 activities (R14.AC1) | developers |
| DEF-012 | Medium | Missing email/phone cannot be reported as a risk (R17.AC1 with the deny-list) | developers |
| DEF-013 | Medium | Lead with no activities: timeline shows no "no activity" message (R8.AC2) | developers |
| DEF-015 | Medium | Only the first 100 activities are used (TC-069) | developers |
| DEF-005 | Low | 20 leads per page instead of 30 | developers |
| DEF-014 | Medium (spec conflict) | NFR3 (no user name stored) vs R19 (userName in decision record) | BA |
| DEF-009 | Medium (spec question) | 30/60/90 windows: CSV expects bands, app is cumulative, R14 silent | BA |
| DEF-002, DEF-010, DEF-011 | Low (spec question) | CSV wording vs app wording ("Username", "Poor fit", "not enough data" texts) | BA |

## 5. BLOCKED items (owner)

| Item | Blocks | Owner |
|---|---|---|
| BFF staging host (Q18) | dev mode, staging sign-in, MT-069/070/072/079, real-data oracle | tech lead / developers |
| Bedrock access on the BFF | AI content in integration/dev (TC-070..099 AI parts, TC-119 step 6, TC-121, TC-122, prompt-injection response) | developers / sponsor |
| Staging QA account (`QA_USER`/`QA_PASSWORD`) | dev mode, manual runs | sponsor / PlayClay PO |
| `dev-lead-ids.json` scenario mapping | dev scenario tests | BA + QA |
| Window rule, fit bands and unlisted values, time zone, message wording (O-1, O-3, O-4, O-5) | TC-061/066 60-90 values, TC-057, `test_fit_value_outside_icp_lists` | BA |
| ICP v2.0 config (R20.AC2) | `test_icp_version_change_shows_new_version`, MT-031 | developers |
| NFR6 / NFR7 criteria (Q9) | availability test; accessibility pass/fail | PO / tech lead |

## 6. Not tested yet, and why

- Real PlayClay data, real Bedrock output and the hosted BFF: no host, account or AWS access yet.
- Manual cases (89): not executed. Most need staging (Q18) or Bedrock.
- Visual comparison with the mockups (MT-008, MT-017..MT-021): manual only.
- Load test (MT-069) and log/egress reviews (MT-070, MT-072, MT-074): need staging.
- Cross-browser: Chromium only.

## 7. Provisional verdict

**No-go for staging sign-off yet.** The reasons:

1. High defects DEF-004 (no timeout), DEF-006 (AI statements not linked to sources, R-AI1) and DEF-007 (duplicate risk cannot appear, R17.AC4) break Must requirements.
2. The AI sections and the hosted BFF have not been tested with real services (Q18, Bedrock).

**Go for staging** once DEF-004, DEF-006 and DEF-007 are fixed, the BA rules on DEF-009 and DEF-014, the BFF is hosted, and the dev-mode run plus the manual AI cases (MT-045..MT-062) pass. The Medium defects can be accepted with a dated fix plan if the sponsor agrees.

## 8. Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| QA lead | | | |
| Tech lead | Sai Pabboju | | |
| Product owner | Abdul Khadar Md | | |
| BA | Madhuri Yedida | | |
