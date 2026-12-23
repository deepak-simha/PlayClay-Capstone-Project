import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface DenyListConfig {
  version: string;
  deniedKeys: string[];
  deniedKeyPatterns: string[];
}

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadDenyList(): DenyListConfig {
  const path = join(__dirname, '../../config/ai-field-denylist.json');
  return JSON.parse(readFileSync(path, 'utf8')) as DenyListConfig;
}

let cached: DenyListConfig | null = null;

export function getDenyListConfig(): DenyListConfig {
  if (!cached) {
    cached = loadDenyList();
  }
  return cached;
}

/** Test helper — reset cached config. */
export function resetDenyListCache(): void {
  cached = null;
}

/**
 * Compile deny-list patterns. Config uses PCRE-style `(?i)` prefixes from design.md;
 * JavaScript RegExp needs the `i` flag instead of that inline group.
 */
export function compileDeniedPattern(pattern: string): RegExp {
  if (pattern.startsWith('(?i)')) {
    return new RegExp(pattern.slice(4), 'i');
  }
  return new RegExp(pattern);
}

function keyIsDenied(key: string, config: DenyListConfig): boolean {
  const lower = key.toLowerCase();
  if (config.deniedKeys.some((k) => k.toLowerCase() === lower)) {
    return true;
  }
  return config.deniedKeyPatterns.some((pattern) => compileDeniedPattern(pattern).test(key));
}

/**
 * Recursively omit deny-listed keys (Q13 / R22). Empty objects/arrays after strip are dropped.
 */
export function stripDeniedFields<T>(input: T, config: DenyListConfig = getDenyListConfig()): T {
  return stripValue(input, config) as T;
}

function stripValue(value: unknown, config: DenyListConfig): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    const next = value
      .map((item) => stripValue(item, config))
      .filter((item) => item !== undefined);
    return next;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (keyIsDenied(key, config)) {
        continue;
      }
      const stripped = stripValue(child, config);
      if (stripped === undefined) {
        continue;
      }
      if (
        typeof stripped === 'object' &&
        stripped !== null &&
        !Array.isArray(stripped) &&
        Object.keys(stripped as object).length === 0
      ) {
        continue;
      }
      out[key] = stripped;
    }
    return out;
  }
  return value;
}

/** True if a serialized payload still contains a deny-listed key name. */
export function payloadContainsDeniedKey(
  payload: unknown,
  config: DenyListConfig = getDenyListConfig(),
): boolean {
  return containsDenied(payload, config);
}

function containsDenied(value: unknown, config: DenyListConfig): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsDenied(item, config));
  }
  if (typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (keyIsDenied(key, config)) {
        return true;
      }
      if (containsDenied(child, config)) {
        return true;
      }
    }
  }
  return false;
}
