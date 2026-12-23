"""Start what a mode needs, run pytest, stop everything.

    python tools/run_suite.py --mode intercept   [-- extra pytest args]
    python tools/run_suite.py --mode integration
    python tools/run_suite.py --mode staging     (APP_URL = deployed SPA, intercept backend)
    python tools/run_suite.py --mode dev         (APP_URL, QA_USER, QA_PASSWORD from env)
    python tools/run_suite.py --mode intercept --spa-dir ../.work/spa-mutant/dist/... --tag mutant

Results: qa/reports/allure-results/<tag>/ and qa/reports/junit-<tag>.xml.
Secrets are read from env only and never printed.
"""
from __future__ import annotations

import argparse
import os
import secrets
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

AUTOMATION = Path(__file__).resolve().parents[1]
QA = AUTOMATION.parent
WORK = QA / ".work"
REPORTS = QA / "reports"
SPA_DEFAULT = WORK / "spa" / "dist" / "playclay-lead-screens" / "browser"


def _wait(url: str, seconds: float = 60) -> None:
    end = time.time() + seconds
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=3):  # noqa: S310 - local servers
                return
        except OSError:
            time.sleep(0.5)
    raise SystemExit(f"Timed out waiting for {url}")


def _free(port: int) -> bool:
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", port)) != 0


def _start(cmd: list[str], cwd: Path, env: dict, log: Path) -> subprocess.Popen:
    log.parent.mkdir(parents=True, exist_ok=True)
    fh = open(log, "w", encoding="utf-8")  # noqa: SIM115 - closed with the process
    return subprocess.Popen(cmd, cwd=cwd, env=env, stdout=fh, stderr=subprocess.STDOUT)


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--mode", required=True, choices=["intercept", "integration", "staging", "dev"])
    p.add_argument("--spa-dir", default=str(SPA_DEFAULT))
    p.add_argument("--tag", default=None, help="results folder name (default = mode)")
    p.add_argument("pytest_args", nargs="*")
    a = p.parse_args()
    tag = a.tag or a.mode
    env = dict(os.environ)
    env["QA_MODE"] = a.mode
    env.setdefault("PYTHONUTF8", "1")
    procs: list[subprocess.Popen] = []
    py = sys.executable
    logs = REPORTS / "logs"
    try:
        if a.mode in ("intercept", "integration"):
            env["APP_URL"] = "http://localhost:4200/"
            if not _free(4200):
                raise SystemExit("Port 4200 is busy; stop the other server first")
            procs.append(_start([py, str(AUTOMATION / "tools" / "spa_server.py"), "--dir", a.spa_dir, "--port", "4200"],
                                AUTOMATION, env, logs / f"spa-{tag}.log"))
            _wait("http://localhost:4200/")
        if a.mode == "integration":
            # Throwaway sign-in for the fake PlayClay; never a real account.
            env.setdefault("QA_USER", "rep.integration@qa-org.example")
            env.setdefault("QA_PASSWORD", "qa-" + secrets.token_urlsafe(12))
            env["QA_FAKE_PLAYCLAY_URL"] = "http://127.0.0.1:4010"
            for port in (4010, 3000):
                if not _free(port):
                    raise SystemExit(f"Port {port} is busy; stop the other server first")
            procs.append(_start([py, str(AUTOMATION / "fake_playclay" / "server.py"), "--port", "4010"],
                                AUTOMATION, env, logs / "fake-playclay.log"))
            _wait("http://127.0.0.1:4010/__qa/health")
            bff = WORK / "bff"
            if not (bff / "node_modules").exists():
                raise SystemExit("Run `python tools/prepare_app.py bff` first")
            run_dir = WORK / "bff-run"  # empty cwd: no developer .env is ever loaded
            run_dir.mkdir(parents=True, exist_ok=True)
            bff_env = {k: v for k, v in env.items() if not k.startswith(("AWS_", "BEDROCK_"))}
            bff_env.update({
                "PORT": "3000", "NODE_ENV": "development", "CORS_ORIGINS": "http://localhost:4200",
                "SESSION_SECRET": "qa-" + secrets.token_urlsafe(24),
                "PLAYCLAY_LOGIN_URL": "http://127.0.0.1:4010/dev/baton/auth/playclay/login/v1",
                "PLAYCLAY_LEADS_URL": "http://127.0.0.1:4010/dev/playclay/leads",
                "PLAYCLAY_ACTIVITY_URL": "http://127.0.0.1:4010/dev/playclay/activity",
                "AWS_REGION": "us-east-1",
            })
            tsx = bff / "node_modules" / "tsx" / "dist" / "cli.mjs"
            procs.append(_start(["node", str(tsx), str(bff / "src" / "index.ts")], run_dir, bff_env,
                                logs / "bff.log"))
            _wait("http://localhost:3000/health", 90)
        if a.mode in ("staging", "dev"):
            if not env.get("APP_URL"):
                print(f"SKIP {a.mode}: APP_URL is not set")
                return 0
            try:
                with urllib.request.urlopen(env["APP_URL"], timeout=15):  # noqa: S310
                    pass
            except OSError as exc:
                print(f"SKIP {a.mode}: APP_URL is not reachable ({type(exc).__name__})")
                return 0
        results = REPORTS / "allure-results" / tag
        results.mkdir(parents=True, exist_ok=True)
        cmd = [py, "-m", "pytest", f"--alluredir={results}", f"--junitxml={REPORTS / f'junit-{tag}.xml'}",
               "-p", "no:cacheprovider", *a.pytest_args]
        print("+ pytest", " ".join(a.pytest_args), f"[mode={a.mode}]", flush=True)
        return subprocess.call(cmd, cwd=AUTOMATION, env=env)
    finally:
        for proc in reversed(procs):
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    sys.exit(main())
