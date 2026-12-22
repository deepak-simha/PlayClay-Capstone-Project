#!/usr/bin/env bash
# Local self-check without secrets: synthetic data -> QA copies of SPA and BFF ->
# intercept -> integration (real BFF + fake PlayClay) -> traceability -> Allure.
# Usage: ./run-mock.sh [both|intercept|integration] [--mutation]
set -euo pipefail
cd "$(dirname "$0")"
MODE="${1:-both}"
PY=.venv/bin/python
if [ ! -x "$PY" ]; then
  python3 -m venv .venv
  "$PY" -m pip install -q -r requirements.txt
  "$PY" -m playwright install --with-deps chromium
fi
[ -d node_modules ] || npm ci --no-audit --no-fund

"$PY" test-data/gen_test_data.py
"$PY" automation/tools/prepare_app.py spa
"$PY" automation/tools/prepare_app.py bff
rm -rf reports/allure-results

status=0
pushd automation >/dev/null
if [[ "$MODE" == both || "$MODE" == intercept ]]; then "../$PY" tools/run_suite.py --mode intercept || status=1; fi
if [[ "$MODE" == both || "$MODE" == integration ]]; then "../$PY" tools/run_suite.py --mode integration || status=1; fi
if [[ " $* " == *" --mutation "* ]]; then "../$PY" tools/mutation_check.py || status=1; fi
"../$PY" tools/traceability.py --fail-on-gap || status=1
"../$PY" tools/build_manual_xlsx.py
popd >/dev/null

dirs=$(find reports/allure-results -mindepth 1 -maxdepth 1 -type d ! -name 'mutant*')
# shellcheck disable=SC2086
npx allure generate $dirs --config allurerc.mjs --clean
echo "Allure report:       $(pwd)/reports/allure-report/index.html"
echo "Traceability report: $(pwd)/reports/traceability/traceability.md"
exit $status
