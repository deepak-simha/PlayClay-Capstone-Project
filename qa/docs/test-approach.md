# Test approach

## Scope

Sign-in, Leads, Lead Details and Lead Analysis of the PlayClay Lead screens
(`requirements.md` v2.11, `design.md` v3.5). Out of scope: requirements
section 8. Inputs are the two user CSVs in `qa/test-cases/`.

## Independence

- Expected results come from the CSV Expected Result and from QA's oracle
  (`automation/utils/rules_oracle.py` with `test-data/qa_config.json`), which
  implements `requirements.md`. Application code and config are read only to find
  routes, locators and data shapes.
- Values that the requirements leave open are `null` in `qa_config.json`; tests that
  need them skip as `BLOCKED: <what is missing> (owner)`.
- When the app differs from a requirement or a CSV expectation, the test is not
  weakened. The defect is logged in `test-cases/defect-log.csv` and the test carries
  `@pytest.mark.defect("DEF-xx")`. While the defect is Open the test runs as
  `xfail(strict=True)`: the assertion still runs, CI stays green, and when the bug is
  fixed the unexpected pass fails the run until the defect is closed in the log.

## Run modes

| Mode | SPA | BFF | PlayClay | AI | When |
|---|---|---|---|---|---|
| intercept | QA build of the developers' SPA (`qa/.work/spa`) | Playwright routes answer in the BFF contract shape | synthetic dataset | QA fake that only uses what the SPA sent (minus deny-list) | every PR and push |
| integration | same build | developers' BFF, unchanged, run from a QA copy (`qa/.work/bff`) with dummy env values | `automation/fake_playclay` (synthetic data, API_docs shape, fault injection) | none: BFF has no AWS keys, AI sections show their error state | every PR and push |
| staging | deployed GitHub Pages SPA | Playwright routes (as intercept) | synthetic | QA fake | after `CI/CD (staging)` succeeds, if `QA_SPA_URL` is set |
| dev | real hosted SPA | real hosted BFF | real PlayClay staging | real Bedrock | manual "Run workflow", environment `dev` |

Developer folders are never written to: builds happen in the git-ignored
`qa/.work/`, and the BFF runs with an empty working directory so no local `.env`
is loaded.

## Test data

`test-data/gen_test_data.py` (fixed seed) writes `generated/dataset.json` (1038
leads: 37 named scenarios, 1000 filler leads, one lead of another organisation) and
`generated/expected_results.csv` from the oracle. Dates are offsets in minutes and
become timestamps when a server answers, so "exactly 7 days" or "29 vs 31 days"
stay exact on any day. Names are fictional, e-mails use `.example` domains, phones
are 555-01xx.

## Levels and tags

- `tests/ui/` one file per module, one test per automation CSV row (`@tc`, `@req`).
- `tests/api/` real-BFF checks the browser cannot see (integration only).
- `tests/data_validation/` rules oracle against the first N records of any mode.
- `tests/static/` pipeline and repository review (NFR9, US-11.AC1, US-13.AC1).
- Framework checks tagged `security`, `a11y` (axe WCAG 2.1 AA, report only), `perf`
  (NFR1 p95 over warm-cache loads), `smoke`.

## Self-check (planted bugs)

`tools/mutation_check.py` plants each bug in a QA copy of the SPA (one build per bug
with `--separate`) or in the simulated BFF, then runs the detector tests. Every bug
must make at least one detector fail. Report: `reports/mutation/mutation-report.md`.

## Traceability

`tools/traceability.py` reads `requirements.md`, the markers (AST), both CSVs and the
Allure results, and writes per-AC and per-CSV-row reports. `--fail-on-gap` fails if an
AC or NFR has no automated test and no manual case, or if a CSV row has no test and
was not moved to manual.
