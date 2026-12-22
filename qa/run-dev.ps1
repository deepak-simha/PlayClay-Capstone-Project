<#
  Run the suite against the real hosted app (dev mode).
  Asks for the SPA URL, BFF URL, user name and password at run time.
  Values live only in this PowerShell process and are removed at the end;
  nothing is written to disk or printed.
  Optional: test-data/dev-lead-ids.json (git-ignored) maps scenarios to real lead ids.
#>
$ErrorActionPreference = 'Stop'
$qa = $PSScriptRoot
Set-Location $qa
$py = Join-Path $qa '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { throw "Run ./run-mock.ps1 once first to create .venv" }

$url = Read-Host 'SPA URL (APP_URL), e.g. https://<org>.github.io/<repo>/'
$bff = Read-Host 'BFF URL the SPA calls (QA_BFF_URL), e.g. https://bff.example'
$user = Read-Host 'QA user name'
$sec = Read-Host 'QA password' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try {
  $env:APP_URL = $url
  $env:QA_BFF_URL = $bff
  $env:QA_USER = $user
  $env:QA_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  & $py test-data/gen_test_data.py | Out-Null
  Remove-Item -Recurse -Force reports/allure-results/dev -ErrorAction SilentlyContinue
  Push-Location automation
  try {
    & $py tools/run_suite.py --mode dev
    & $py tools/traceability.py --modes dev
  } finally { Pop-Location }
  npx allure generate reports/allure-results/dev --config allurerc.mjs --clean 2>&1 | Out-Host
  Write-Host "Allure report: $qa\reports\allure-report\index.html"
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  Remove-Item Env:QA_PASSWORD, Env:QA_USER, Env:APP_URL, Env:QA_BFF_URL -ErrorAction SilentlyContinue
}
