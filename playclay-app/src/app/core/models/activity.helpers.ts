import { PlayClayActivity, activityType } from './activity.model';

export interface TimelineEntry {
  key: string;
  kind: 'activity' | 'lead-created';
  dateLabel: string;
  sortKey: number;
  monthLabel: string;
  title: string;
  subtitle: string;
  activity?: PlayClayActivity;
}

function parseActivityInstant(activity: PlayClayActivity): number {
  const datePart = String(activity.start_date ?? '').trim();
  if (!datePart) {
    return 0;
  }
  const timePart = String(activity.start_time ?? '').trim();
  const iso = timePart ? `${datePart.slice(0, 10)}T${timePart}:00` : datePart;
  const ms = Date.parse(iso);
  if (!Number.isNaN(ms)) {
    return ms;
  }
  const fallback = Date.parse(datePart);
  return Number.isNaN(fallback) ? 0 : fallback;
}

function formatShortDate(ms: number): string {
  if (!ms) {
    return '';
  }
  return new Date(ms).toLocaleDateString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function formatMonthLabel(ms: number): string {
  if (!ms) {
    return 'Unknown';
  }
  return new Date(ms).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
  }).toUpperCase();
}

export function isOpenActivity(activity: PlayClayActivity): boolean {
  if (activity.is_closed === true) {
    return false;
  }
  if (activity.is_active === false) {
    return false;
  }
  const status = String(activity.status ?? '').trim().toLowerCase();
  if (status === 'completed' || status === 'closed' || status === 'cancelled') {
    return false;
  }
  return true;
}

export function openActivitiesCount(activities: PlayClayActivity[]): number {
  return activities.filter(isOpenActivity).length;
}

export function lastActivity(activities: PlayClayActivity[]): PlayClayActivity | null {
  if (!activities.length) {
    return null;
  }
  return [...activities].sort((a, b) => parseActivityInstant(b) - parseActivityInstant(a))[0] ?? null;
}

/** Next open activity from today onward; otherwise none (PlayClay "Nothing scheduled"). */
export function nextUpActivity(activities: PlayClayActivity[]): PlayClayActivity | null {
  const open = activities.filter(isOpenActivity);
  if (!open.length) {
    return null;
  }
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const upcoming = open
    .filter((a) => parseActivityInstant(a) >= startOfToday.getTime())
    .sort((a, b) => parseActivityInstant(a) - parseActivityInstant(b));
  return upcoming[0] ?? null;
}

export function relativeActivityLabel(activity: PlayClayActivity): string {
  const ms = parseActivityInstant(activity);
  if (!ms) {
    return displayOrDash(activityType(activity));
  }
  const dayMs = 24 * 60 * 60 * 1000;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const diffDays = Math.round((startOfToday.getTime() - new Date(ms).setHours(0, 0, 0, 0)) / dayMs);
  if (diffDays === 0) {
    return 'Today';
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  if (diffDays === -1) {
    return 'Tomorrow';
  }
  return formatShortDate(ms);
}

export function buildTimeline(
  activities: PlayClayActivity[],
  createdDate?: string,
): TimelineEntry[] {
  const entries: TimelineEntry[] = activities.map((activity, index) => {
    const ms = parseActivityInstant(activity);
    const type = activityType(activity) || 'Activity';
    return {
      key: String(activity._id ?? `activity-${index}`),
      kind: 'activity' as const,
      dateLabel: formatShortDate(ms),
      sortKey: ms,
      monthLabel: formatMonthLabel(ms),
      title: type,
      subtitle: String(activity.description ?? '').trim(),
      activity,
    };
  });

  const createdMs = createdDate ? Date.parse(createdDate) : NaN;
  if (!Number.isNaN(createdMs)) {
    entries.push({
      key: 'lead-created',
      kind: 'lead-created',
      dateLabel: formatShortDate(createdMs),
      sortKey: createdMs,
      monthLabel: formatMonthLabel(createdMs),
      title: 'Lead created',
      subtitle: '',
    });
  }

  return entries.sort((a, b) => b.sortKey - a.sortKey);
}

function displayOrDash(value: string): string {
  return value.trim() || '—';
}

export function activitySummaryLine(activity: PlayClayActivity): string {
  const type = activityType(activity) || 'Activity';
  const desc = String(activity.description ?? '').trim();
  return desc ? `${type} — ${desc}` : type;
}

export { parseActivityInstant, formatShortDate };
