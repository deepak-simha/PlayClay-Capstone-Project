# Issues for developers and open questions (round 2)

Re-tested on `feature/capstone-complete-adr13-ui-ci` at `79910fe` (2026-12-22), after your reply
(`docs/qa-reply-developer-issues.md`). Round 1 is in git history.
Full details: `qa/test-cases/defect-log.csv`, and the Allure report from the "QA suite" workflow.

**How re-testing works:** fix on your branch and push. Tests linked to an open defect run as
strict known failures. When the fix lands they pass and the run shows "XPASS(strict)" until QA
closes the defect. A red XPASS after your push means the fix works.

## 1. Verified fixed and closed

| ID | Fix confirmed by |
|---|---|
| DEF-001 sign-in required messages | TC-002, TC-003, TC-004 |
| DEF-003 status path | status-path test (stages and current stage) |
| DEF-004 timeouts ("Unable to reach the service" after 30 s) | TC-008, TC-025, TC-032, TC-063 (intercept and integration) |
| DEF-005 30 leads per page | TC-026 |
| DEF-006 source chips name the field | TC-085, TC-087, TC-121 |
| DEF-007 duplicate facts sent as `computedHints` | TC-084, TC-150 (twin on page 1). See DEF-017 for the remaining gap |
| DEF-008 full Analysis timeline | TC-061 |
| DEF-012 missing-field facts | TC-083 |
| DEF-013 "No activity yet" on Lead Details | TC-030 |
| DEF-015 activity paging | TC-069 (520 activities) |
| DEF-002, 009, 010, 011, 014 | Ruled by the BA (Q-B1..Q-B5); QA updated the CSV and tests |

## 2. Still open (developers)

| ID | Sev | Problem | Expected | Suggested fix | Test |
|---|---|---|---|---|---|
| DEF-016 | Medium | On Leads, the link for a lead without a name shows "Unnamed lead" but its accessible name is "Open lead unnamed". axe rule `label-content-name-mismatch` (WCAG 2.5.3), serious, 2 elements | 0 WCAG 2.2 AA failures (NFR7) | Use `aria-label="Open lead Unnamed lead"`, or drop the aria-label so the visible text is the name | `test_axe_wcag22_aa[leads]` |
| DEF-017 | Medium | `DuplicateCheckService` compares only the first 30 leads (`offset 0, limit 30`). A twin further down the list is not found | Possible duplicate when **another organisation lead** has the same normalised email and phone (R17.AC4) | Page through the org's leads (like the activity paging), or have the BFF/PlayClay search by email+phone | `test_duplicate_found_beyond_first_page` |

## 3. Still waiting on developers / tech lead

| # | Item | Blocks |
|---|---|---|
| Q-D2 / Q18 | Hosted BFF URL | dev mode, staging sign-in, MT-069/070/072/079 |
| Q-D3 / Q19 | Pages to hosted BFF cookie (SameSite=None; Secure) | sign-in on staging, cookie test on HTTPS |
| Q-D4 / DR-09 | Bedrock on a test BFF, or a mock-AI switch | AI content in integration/dev (27 BLOCKED tests in integration), MT-045..062 |
| Q-D6 | Real Activity API sample with `activity_type` values | channel mapping on real data |
| Q-D8 | Merge of your branch to `main` | QA PR base; `workflow_run` staging trigger |
| DR-01..07 | `data-testid` attributes (optional, raises locator stability) | none blocking |
| DR-10 | Second ICP rules version | R20.AC2 (BLOCKED test), MT-031 |

## 4. Still waiting on BA / product owner / sponsor

| # | Item | Blocks |
|---|---|---|
| Q-B9 | Staging QA account and `dev-lead-ids.json` values, sent out of band | dev mode |
| Q-B10 | QA lead and security reviewer sign-off rows | final sign-off |
