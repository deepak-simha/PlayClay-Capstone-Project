import { PlayClayActivity } from './activity.model';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse a PlayClay timestamp as a UTC instant (Q-B4). */
export function parseUtcInstant(value: unknown): number | null {
  const raw = String(value ?? '').trim();
  if (!raw) {
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const ms = Date.parse(`${raw}T00:00:00.000Z`);
    return Number.isNaN(ms) ? null : ms;
  }
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
  const normalized = !hasZone && raw.includes('T') ? `${raw}Z` : raw;
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

export function parseActivityUtcInstant(activity: PlayClayActivity): number | null {
  const datePart = String(activity.start_date ?? '').trim();
  if (!datePart) {
    return null;
  }
  const timePart = String(activity.start_time ?? '').trim();
  if (timePart && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(datePart) && !datePart.includes('T')) {
    return parseUtcInstant(`${datePart.slice(0, 10)}T${timePart}:00`);
  }
  return parseUtcInstant(datePart);
}

/** Signed UTC calendar-day difference: toDate - fromDate. */
export function utcCalendarDayDiff(fromMs: number, toMs: number): number {
  const from = Date.UTC(
    new Date(fromMs).getUTCFullYear(),
    new Date(fromMs).getUTCMonth(),
    new Date(fromMs).getUTCDate(),
  );
  const to = Date.UTC(
    new Date(toMs).getUTCFullYear(),
    new Date(toMs).getUTCMonth(),
    new Date(toMs).getUTCDate(),
  );
  return Math.round((to - from) / DAY_MS);
}

export function utcCalendarDaysAgo(fromMs: number, nowMs = Date.now()): number {
  return Math.max(0, utcCalendarDayDiff(fromMs, nowMs));
}

/** True when the instant's UTC date is today or within the previous `windowDays` UTC dates. */
export function isWithinUtcCalendarDays(
  instantMs: number,
  windowDays: number,
  nowMs = Date.now(),
): boolean {
  const daysAgo = utcCalendarDayDiff(instantMs, nowMs);
  return daysAgo >= 0 && daysAgo <= windowDays;
}
