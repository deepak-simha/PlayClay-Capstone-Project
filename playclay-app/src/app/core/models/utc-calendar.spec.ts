import {
  isWithinUtcCalendarDays,
  parseUtcInstant,
  utcCalendarDayDiff,
  utcCalendarDaysAgo,
} from './utc-calendar';

describe('utc-calendar', () => {
  it('counts UTC calendar days, not leftover hours (Q-B4)', () => {
    const created = Date.parse('2026-12-15T23:30:00.000Z');
    const viewed = Date.parse('2026-12-22T00:10:00.000Z');
    expect(utcCalendarDayDiff(created, viewed)).toBe(7);
    expect(utcCalendarDaysAgo(created, viewed)).toBe(7);
  });

  it('treats a date-only value as that UTC calendar date', () => {
    expect(parseUtcInstant('2026-12-15')).toBe(Date.parse('2026-12-15T00:00:00.000Z'));
  });

  it('includes an activity on the window boundary day (Q-B4)', () => {
    const now = Date.parse('2026-12-22T12:00:00.000Z');
    const thirtyDaysAgo = Date.parse('2026-11-22T23:00:00.000Z');
    const thirtyOneDaysAgo = Date.parse('2026-11-21T00:00:00.000Z');
    expect(isWithinUtcCalendarDays(thirtyDaysAgo, 30, now)).toBeTrue();
    expect(isWithinUtcCalendarDays(thirtyOneDaysAgo, 30, now)).toBeFalse();
  });
});
