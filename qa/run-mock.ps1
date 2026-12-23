<#
  Local self-check without secrets: synthetic data -> build QA copies of the SPA and BFF
  -> intercept mode -> integration mode (real BFF + fake PlayClay) -> traceability -> Allure.
  Usage:  ./run-mock.ps1            (both modes)
          ./run-mock.ps1 -Mutation  (also prove planted bugs are caught)
          ./run-mock.ps1 -Mode intercept
#>
param(
  [ValidateSet('both', 'intercept', 'integration')][string]$Mode = 'both',
  [switch]$Mutation,
  [switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'
$qa = $PSScriptRoot
Set-Location $qa
$py = Join-Path $qa '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) {
  python -m venv .venv
  & $py -m pip install -q -r requirements.txt
  & $py -m playwright install chromium
}
if (-not (Test-Path (Join-Path $qa 'node_modules'))) { npm ci --no-audit --no-fund }

& $py test-data/gen_test_data.py
if (-not $SkipBuild) {
  & $py automation/tools/prepare_app.py spa
  & $py automation/tools/prepare_app.py bff
}
Remove-Item -Recurse -Force reports/allure-results -ErrorAction SilentlyContinue

$codes = @()
Push-Location automation
try {
  if ($Mode -in 'both', 'intercept') { & $py tools/run_suite.py --mode intercept; $codes += $LASTEXITCODE }
  if ($Mode -in 'both', 'integration') { & $py tools/run_suite.py --mode integration; $codes += $LASTEXITCODE }
  if ($Mutation) { & $py tools/mutation_check.py; $codes += $LASTEXITCODE }
  & $py tools/traceability.py --fail-on-gap; $codes += $LASTEXITCODE
  & $py tools/build_manual_xlsx.py
} finally { Pop-Location }

$dirs = Get-ChildItem reports/allure-results -Directory | Where-Object { $_.Name -notlike 'mutant*' } | ForEach-Object { $_.FullName }
$ErrorActionPreference = 'Continue'
npx allure generate @dirs --config allurerc.mjs --clean 2>&1 | Out-Host
Write-Host ""
Write-Host "Allure report:       $qa\reports\allure-report\index.html"
Write-Host "Traceability report: $qa\reports\traceability\traceability.md"
if ($codes | Where-Object { $_ -ne 0 }) { Write-Host "Some steps failed: $codes" -ForegroundColor Red; exit 1 }
Write-Host "All steps passed (BLOCKED and known-defect tests are listed in the reports)." -ForegroundColor Green
