#!/usr/bin/env node
/**
 * T23 — lightweight secret / PII gate for the Capstone repo (US-13.AC1, P19, NFR3).
 * Scans tracked source (not node_modules / dist / .env).
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const skipDirs = new Set([
  'node_modules',
  'dist',
  '.git',
  'coverage',
  '.angular',
  'playwright-report',
  'test-results',
]);

const denyPatterns = [
  { id: 'aws-access-key', re: /AKIA[0-9A-Z]{16}/ },
  { id: 'aws-secret-assignment', re: /AWS_SECRET_ACCESS_KEY\s*=\s*['"][^'"]+['"]/ },
  { id: 'cognito-token-literal', re: /cognitoToken\s*[:=]\s*['"][A-Za-z0-9._-]{20,}['"]/ },
  { id: 'bearer-jwt', re: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/ },
];

const roots = ['playclay-app/src', 'capstone-bff/src', 'capstone-bff/config', 'testdata', 'docs'].filter(
  (p) => existsSync(join(root, p)),
);

/** @type {string[]} */
const hits = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (skipDirs.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|js|mjs|json|md|html|scss|yml|yaml|env\.example)$/i.test(name)) continue;
    if (name === '.env') {
      hits.push(`${relative(root, full)}: committed .env is forbidden`);
      continue;
    }
    const text = readFileSync(full, 'utf8');
    for (const { id, re } of denyPatterns) {
      if (re.test(text)) {
        hits.push(`${relative(root, full)}: matched ${id}`);
      }
    }
  }
}

for (const r of roots) {
  walk(join(root, r));
}

if (!existsSync(join(root, 'testdata/README.md'))) {
  hits.push('testdata/README.md missing (documented synthetic seed required)');
}

if (hits.length) {
  console.error('T23 security scan FAILED:\n' + hits.map((h) => ` - ${h}`).join('\n'));
  process.exit(1);
}

console.log('T23 security scan OK (no secrets / no committed .env; synthetic seed present).');
