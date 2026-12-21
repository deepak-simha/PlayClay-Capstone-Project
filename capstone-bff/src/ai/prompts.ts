import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type AnalysisSection = 'summary' | 'risks' | 'next-action';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROMPT_ROOT = join(__dirname, '../../prompts');
const VERSION = 'v1.0.0';

const SECTION_DIR: Record<AnalysisSection, string> = {
  summary: 'summary',
  risks: 'risks',
  'next-action': 'next-action',
};

export function loadSystemPrompt(section: AnalysisSection): string {
  const path = join(PROMPT_ROOT, SECTION_DIR[section], VERSION, 'system.md');
  return readFileSync(path, 'utf8').trim();
}

export function buildUserPrompt(
  section: AnalysisSection,
  modelInput: unknown,
  extras?: Record<string, unknown>,
): string {
  const payload = {
    section,
    promptVersion: VERSION,
    data: modelInput,
    ...(extras ? { extras } : {}),
  };
  return `Analyse this PlayClay lead data and return the JSON contract for section "${section}".\n\n${JSON.stringify(payload)}`;
}
