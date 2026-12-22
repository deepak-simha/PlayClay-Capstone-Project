# QA sign-off report (draft, round 2)

| Field | Value |
|---|---|
| Product | PlayClay Lead screens (Sign-in, Leads, Lead Details, Lead Analysis) |
| Spec | `requirements.md` v2.17, `design.md` v3.10 |
| Build under test | `feature/capstone-complete-adr13-ui-ci` at `79910fe` (SPA + Capstone BFF) |
| QA branch | `feature/qa-suite` (developers' branch merged in, QA files only on top) |
| Date | 2026-12-22 |
| Prepared by | QA (AI-assisted) |
| Status | **Draft, provisional verdict** (no staging/dev run yet) |

## 1. Results per mode (local run, 2026-12-22)

| Mode | Passed | Known defect (xfail, strict) | BLOCKED | Not applicable | Failed |
|---|---|---|---|---|---|
| intercept (SPA + simulated BFF) | 137 | 2 (DEF-016, DEF-017) | 2 | 9 | 0 |
| integration (SPA + real BFF + fake PlayClay) | 122 | 1 (DEF-016) | 27 | 0 | 0 |
| staging (deployed SPA) | not run: `QA_SPA_URL` not set | | | | |
| dev (real hosted app) | not run: BLOCKED by Q18 (no BFF host) | | | | |

Integration BLOCKED tests are mostly AI content (no Bedrock on the BFF).
Before closing, the 10 developer defects were confirmed by XPASS(strict) on the first run in both modes.

**Planted-bug check:** 13 bugs (12 in QA copies of the SPA, one build per bug; 1 in the simulated BFF).
**13 caught, 0 missed.**

## 2. Traceability

| Measure | Value |
|---|---|
| Requirement items (ACs + NFRs + AI rules, v2.17) | 89 |
| Covered (automated or manual) | 89 |
| Not covered | **0** |
| Automation CSV rows | 119: 109 automated, 10 moved to manual, 0 without a test |
| Manual CSV rows | 79 (+10 moved = 89 in `manual-test-cases.xlsx`) |

## 3. Key checks

| Check | Result |
|---|---|
| Browser calls only the BFF (R23.AC1, NFR5, R-AI6) | Pass |
| No token, password or user name in browser storage, also after a decision (NFR3, Q-B2) | Pass |
| Real BFF cookie HttpOnly + SameSite (NFR3) | Pass (HTTP; Secure needs HTTPS, Q19) |
| Real BFF model input strips gender/email/phone in any casing (R22.AC2/AC4) | Pass |
| Real BFF rejects login values over 128 characters (NFR11) | Pass |
| Timeouts: clear error after 30 s on sign-in, leads, details, activity (NFR6, R2.AC2, R7.AC2, R8.AC3, R14.AC2) | Pass |
| Snapshot / Fit / Activity vs QA oracle with UTC calendar days and cumulative windows (R12-R15, Q-B1, Q-B4) | Pass |
| AI chips name real source fields (R-AI1) | Pass (intercept; real model output BLOCKED) |
| Duplicate risk via `computedHints` (R17.AC4) | Pass for page 1; fails beyond page 1 (DEF-017) |
| NFR1 warm-cache p95 (10 loads, local) | Pass |
| WCAG 2.2 AA (axe, NFR7) | Pass on Sign-in, Lead Details, Lead Analysis; Leads fails `label-content-name-mismatch` (DEF-016) |

## 4. Open defects

| ID | Severity | Title | Owner |
|---|---|---|---|
| DEF-016 | Medium | Unnamed lead links: accessible name does not contain the visible text (NFR7) | developers |
| DEF-017 | Medium | Duplicate check scans only the first 30 leads (R17.AC4) | developers |

All 15 round-1 defects are closed (10 fixed and verified, 5 ruled by the BA).

## 5. BLOCKED items (owner)

| Item | Owner |
|---|---|
| Hosted BFF (Q18) and Pages cookie (Q19) | tech lead / developers |
| Bedrock or mock-AI switch for QA runs (Q-D4, DR-09) | developers / sponsor |
| Staging QA account and lead ids (Q-B9, out of band) | sponsor / BA |
| Second ICP rules version (R20.AC2, DR-10) | developers |
| Real Activity API sample (Q-D6) | API owner |

## 6. Not tested yet

- Real PlayClay data, real Bedrock output and the hosted BFF.
- Manual cases (89): not executed; most need staging or Bedrock.
- Mockup comparison, load test, log and egress reviews (need staging).
- Chromium only.

## 7. Provisional verdict

**Go for staging once DEF-016 and DEF-017 are fixed (or accepted by the sponsor) and the dev-mode run plus the
manual AI cases (MT-045..MT-062) pass on the hosted BFF.** No High defect is open. Final Go/No-go waits on
the staging run (Q18) and Bedrock access.

## 8. Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| QA lead | | Pending staging re-test | |
| Tech lead | Sai Pabboju | Approved (design G3) | 2026-12-22 |
| Product owner | Abdul Khadar Md | Approved (requirements G2) | 2026-12-22 |
| BA | Madhuri Yedida | Approved (requirements G2) | 2026-12-22 |
| Security reviewer | | Pending | |
