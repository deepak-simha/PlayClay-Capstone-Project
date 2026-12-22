# PlayClay QA suite

QA framework for the PlayClay Lead screens: Playwright (Python) with a Page Object
Model, every row of the automation CSV automated or moved to manual, a QA oracle
built from `requirements.md`, three backend modes, traceability and CI.
Everything QA owns is in `qa/` plus `.github/workflows/qa.yml`. No developer file
is changed; builds run on copies in the git-ignored `qa/.work/`.

```
qa/
  run-mock.ps1 / run-mock.sh   data -> build copies -> intercept + integration -> traceability -> Allure
  run-dev.ps1                  real hosted app; asks URL, user, password at run time
  requirements.txt             pinned Python packages (3.12 CI, 3.14 local)
  package.json, allurerc.mjs   Allure 3 (single-file HTML)
  test-data/                   qa_config.json (rules, TBD = null), gen_test_data.py, dev-lead-ids.example.json
  test-cases/                  user CSVs (credentials replaced by <QA_USER>/<QA_PASSWORD>), manual xlsx, defect-log.csv
  docs/                        qa-analysis.md (incl. Pending items), test-approach.md, testids.md, qa-signoff-report.md
  automation/
    pytest.ini, conftest.py    markers tc/req/smoke/security/a11y/perf/modes/defect; Allure labels
    config/settings.py         env-based settings
    locators/, pages/          one locator file and one page object per page
    utils/                     rules_oracle.py, data_loader.py, csv_cases.py, text.py, blocked.py
    backends/                  intercept (simulated BFF + fake AI), integration, dev
    fake_playclay/server.py    fake PlayClay Login/Leads/Activity for the real BFF
    tests/ui|api|data_validation|static
    tools/                     run_suite.py, prepare_app.py, mutation_check.py, traceability.py,
                               build_manual_xlsx.py, spa_server.py
```

## 1. Local run (no secrets)

Needs Python 3.12+, Node 20+, Git.

```powershell
cd qa
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m playwright install chromium
npm ci
.\run-mock.ps1              # intercept + integration, traceability, Allure
.\run-mock.ps1 -Mutation    # also plant bugs and check each one is caught
.\run-mock.ps1 -Mode intercept -SkipBuild   # quick rerun of one mode
```

On Linux/macOS: `./run-mock.sh [both|intercept|integration] [--mutation]`.

What happens:
1. `test-data/gen_test_data.py` writes `test-data/generated/` (synthetic data and `expected_results.csv`) and prints the boundary results.
2. `automation/tools/prepare_app.py` copies `playclay-app/` and `capstone-bff/` to `qa/.work/`, installs them from their lock files and builds the SPA.
3. `tools/run_suite.py --mode intercept` serves the SPA on `http://localhost:4200`; Playwright answers the BFF calls.
4. `tools/run_suite.py --mode integration` starts the fake PlayClay (`:4010`) and the developers' BFF (`:3000`, dummy env values, no AWS keys), then runs the same tests.

Reports (all under `qa/reports/`, git-ignored):

| Report | Path |
|---|---|
| Allure (one HTML file) | `reports/allure-report/index.html` |
| Traceability per AC and per CSV row | `reports/traceability/traceability.md`, `.csv`, `tc-results.csv`, `summary.md` |
| Planted bugs | `reports/mutation/mutation-report.md` |
| Accessibility (axe) | `reports/a11y/<page>.json` |
| JUnit, server logs, Playwright traces | `reports/junit-<mode>.xml`, `reports/logs/`, `reports/playwright/` |

To reproduce a slow CI runner locally, slow the browser CPU: `$env:QA_CPU_THROTTLE='4'` (4x slower) before
`tools/run_suite.py`; remove it afterwards with `Remove-Item Env:QA_CPU_THROTTLE`.

Reading results: **passed**; **xfail** means a known open defect (`@pytest.mark.defect("DEF-xx")`): the assertion still runs, and when the bug is fixed the unexpected pass fails the run until the defect is closed in `defect-log.csv`; **skipped "BLOCKED: ..."** means a value or access is missing, with the owner; **skipped "N/A in <mode>"** means the check belongs to another mode.

## 2. Real app (dev mode)

```powershell
cd qa
.\run-dev.ps1
```

It asks for the SPA URL, the BFF URL, the user name and the password. They are kept
only in that PowerShell process and are removed at the end. Nothing is saved or printed.
Optional: copy `test-data/dev-lead-ids.example.json` to `test-data/dev-lead-ids.json`
(git-ignored) and put the real lead id for each scenario; unmapped scenarios skip as
BLOCKED. QA never changes dev data; faults on dev are simulated in the browser only.

## 3. CI (`.github/workflows/qa.yml`)

| Trigger | Jobs |
|---|---|
| Every pull request; push to `main` and `feature/capstone-complete-adr13-ui-ci` | `QA intercept`, `QA integration` (plus planted-bug check in intercept) |
| `CI/CD (staging)` finished successfully (`workflow_run`) | `QA staging` on the deployed GitHub Pages SPA |
| Actions → QA suite → **Run workflow**, target `intercept` / `integration` / `staging` / `dev` | the chosen job |

- **See a run:** GitHub → Actions → "QA suite" → the run → each job's **Summary** shows results per mode, traceability numbers, the BLOCKED list and the planted-bug table.
- **Allure report:** at the bottom of the run summary, download the artifact `qa-reports-<mode>`, unzip it and open `allure-report/index.html`.
- **Staging URL:** Settings → Secrets and variables → Actions → **Variables** → New repository variable `QA_SPA_URL` = the Pages URL (for example `https://<org>.github.io/<repo>/`). Optional `QA_SPA_BFF_URL` if the staging build points at a hosted BFF. Without `QA_SPA_URL` the staging job writes "Skipped" and passes.
- **Dev environment:** Settings → Environments → New environment `dev` → add variable `QA_APP_URL` (SPA URL) and `QA_BFF_URL` (BFF URL), and secrets `QA_USER` and `QA_PASSWORD`. Until they exist the dev job writes "BLOCKED: BFF staging host (Q18)" and passes.
- **After the merge:** GitHub starts `workflow_run` workflows only from the default branch, so the automatic staging job starts once `qa.yml` is on `main`. Then use Actions → QA suite → Run workflow → target `dev` when the BFF is hosted.
- Permissions are `contents: read`. The workflow never deploys and never uses PlayClay or AWS secrets.

## 4. Manual cases

- `test-cases/manual-test-cases.xlsx`: sheet "Manual test cases" (79 manual rows plus the 10 rows moved from automation, with a "Blocked by" column), sheet "Execution" for results, sheet "Defects".
- Import: most tools (TestRail, Xray, Zephyr, Azure Test Plans) import CSV or XLSX. Map ID, Title, Preconditions, Steps, Expected, Priority and Requirements to the tool's fields; keep the ID so traceability matches.
- Run on staging or dev with the QA account, fill Actual Result / Status / Executed By / Date / Defect ID, and keep evidence (screenshots, HAR) in the tool. Rebuild the xlsx after CSV changes: `python automation/tools/build_manual_xlsx.py`.

## 5. Defects

- Log each defect in `test-cases/defect-log.csv` (ID, Title, TC, Requirement, Severity, Steps, Expected, Actual, Mode, Status, Owner) and in the team's tool with the same ID.
- Tag the failing test with `@pytest.mark.defect("DEF-xx")`. While Status is `Open` it runs as strict xfail.
- After a fix: set Status to `Fixed`, rerun `run-mock.ps1` (and dev when available). The test must pass; then set `Closed`. If it still fails, set it back to `Open`.
- Spec questions (CSV vs app wording, unclear rules) are logged the same way with owner BA; the fix may be a CSV or requirements change instead of code.

## 6. Sign-off

Fill `docs/qa-signoff-report.md` after a full run on staging/dev and the manual pass:
results per mode, traceability numbers, key checks, open defects with owners, BLOCKED
items and what was not tested. Give **Go** when no High defect is open, every
Must AC is passed or accepted, the AI sections and hosted BFF were tested on dev, and
the sponsor accepts any remaining Medium/Low items. Otherwise give **No-go** with
the reasons. The current draft verdict: Go for staging once DEF-016/017 are fixed and the hosted-BFF run passes (see the report).

## 7. Still needed from others

| Need | Owner |
|---|---|
| Hosted BFF (Q18) and the cross-site cookie set-up (Q19) | tech lead / developers |
| Bedrock credentials on the BFF for QA runs, or a staged AI-response switch (DR-09) | developers / sponsor |
| QA staging account for `QA_USER` / `QA_PASSWORD`; `dev` environment and `QA_SPA_URL` variable | sponsor / repo admin |
| Real lead ids per scenario (`dev-lead-ids.json`) | BA + QA |
| Activity API sample response and `activity_type` values | developers / API owner |
| `data-testid` attributes (`docs/testids.md`), optional | developers |
| Fixes for DEF-016 (accessible name) and DEF-017 (duplicate scan beyond page 1) | developers |
| QA lead and security reviewer sign-off | QA lead, security reviewer |

The round-2 status (what was fixed, what is open, what we wait for) is in `docs/developer-issues.md`.
