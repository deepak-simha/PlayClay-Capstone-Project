#!/usr/bin/env node
/**
 * T25 / NFR1 — warm-cache analysis load budget check (p95 ≤ 3s).
 * Uses Playwright against ng serve with BFF mocked and a pre-seeded analysis cache.
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const appDir = join(root, 'playclay-app');
const require = createRequire(join(appDir, 'package.json'));
const { chromium } = require('@playwright/test');
const BFF = 'http://localhost:3000';
const BASE = 'http://127.0.0.1:4200';
const LEAD_ID = 'synth-lead-001';
const RUNS = Number(process.env.NFR1_RUNS || 12);
const BUDGET_MS = 3000;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForUrl(url, timeoutMs = 90_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 200) return;
    } catch {
      /* retry */
    }
    await sleep(500);
  }
  throw new Error(`Server not ready: ${url}`);
}

const ng = spawn(
  process.platform === 'win32' ? 'npm.cmd' : 'npm',
  ['start', '--', '--host', '127.0.0.1', '--port', '4200'],
  { cwd: appDir, stdio: 'pipe', shell: true },
);

try {
  await waitForUrl(BASE);
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.route(`${BFF}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/v1/auth/login')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ok',
          userName: 'rep.synthetic@example.test',
          organizationId: 'org-synth',
        }),
      });
      return;
    }
    if (url.includes('/v1/auth/session')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          authenticated: true,
          userName: 'rep.synthetic@example.test',
          organizationId: 'org-synth',
        }),
      });
      return;
    }
    if (url.includes('/v1/leads/') && !url.includes('analysis')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 1000,
          records: [
            {
              _id: LEAD_ID,
              lead_name: 'Sam Draft',
              company: 'Acme',
              lead_status: 'New',
              created_date: '2026-12-15T15:18:33.597Z',
              owner: [{ owner_name: 'Rep Synthetic' }],
            },
          ],
        }),
      });
      return;
    }
    if (url.includes('/v1/activity')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ statusCode: 1000, records: [] }),
      });
      return;
    }
    if (url.includes('/v1/analysis/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'unavailable', message: 'perf mock' }),
      });
      return;
    }
    await route.fulfill({ status: 200, body: '{}' });
  });

  await page.goto(`${BASE}/sign-in`);
  await page.getByLabel(/user name/i).fill('rep.synthetic@example.test');
  await page.getByLabel(/password/i).fill('x');
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL('**/leads**');

  // Warm path: open analysis once so rule sections compute; then measure reloads with cache.
  await page.goto(`${BASE}/leads/${LEAD_ID}/analysis`);
  await page.getByRole('heading', { name: /lead analysis/i }).waitFor();

  const samples = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = Date.now();
    await page.goto(`${BASE}/leads/${LEAD_ID}/analysis`);
    await page.getByRole('heading', { name: /lead analysis/i }).waitFor();
    await page.getByText('Snapshot').waitFor();
    samples.push(Date.now() - t0);
  }

  await browser.close();

  const sorted = [...samples].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)];
  const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);

  const outDir = join(root, 'docs', 'perf');
  mkdirSync(outDir, { recursive: true });
  const report = `# NFR1 baseline (T25)

| Field | Value |
|---|---|
| Date | ${new Date().toISOString()} |
| Runs | ${RUNS} |
| Samples (ms) | ${samples.join(', ')} |
| Average | ${avg} ms |
| **p95** | **${p95} ms** |
| Budget | ≤ ${BUDGET_MS} ms (warm cache / mocked BFF) |
| Result | ${p95 <= BUDGET_MS ? 'PASS' : 'FAIL'} |

Notes: BFF/Bedrock mocked; measurement is SPA interactive heading+Snapshot visibility after navigation.
`;
  writeFileSync(join(outDir, 'nfr1-baseline.md'), report);
  console.log(report);

  if (p95 > BUDGET_MS) {
    process.exitCode = 1;
  }
} finally {
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(ng.pid), '/T', '/F'], { stdio: 'ignore', shell: true });
    } else {
      ng.kill('SIGTERM');
    }
  } catch {
    /* ignore cleanup errors */
  }
}
