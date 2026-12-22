import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface NextActionDef {
  id: string;
  label: string;
}

let cached: NextActionDef[] | null = null;

export function getNextActions(): NextActionDef[] {
  if (!cached) {
    const path = join(__dirname, '../../config/next-actions.json');
    const raw = JSON.parse(readFileSync(path, 'utf8')) as {
      actions: NextActionDef[];
    };
    cached = raw.actions;
  }
  return cached;
}

export function allowedActionIds(): Set<string> {
  return new Set(getNextActions().map((a) => a.id));
}

export function labelForActionId(actionId: string): string | null {
  return getNextActions().find((a) => a.id === actionId)?.label ?? null;
}
