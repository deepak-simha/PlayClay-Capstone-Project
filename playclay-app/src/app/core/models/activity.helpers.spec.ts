import { buildTimeline, isOpenActivity, openActivitiesCount } from './activity.helpers';

describe('activity.helpers', () => {
  it('counts open activities and builds timeline with lead created', () => {
    const activities = [
      {
        _id: '1',
        activity_type: 'Call',
        description: 'Connect next week',
        start_date: '2026-12-16T00:00:00.000Z',
        is_closed: false,
        is_active: true,
      },
      {
        _id: '2',
        activity_type: 'Email',
        status: 'Completed',
        start_date: '2026-11-12T00:00:00.000Z',
        is_closed: true,
      },
    ];

    expect(isOpenActivity(activities[0]!)).toBeTrue();
    expect(openActivitiesCount(activities)).toBe(1);

    const timeline = buildTimeline(activities, '2026-12-15T15:18:33.597Z');
    expect(timeline.some((e) => e.kind === 'lead-created')).toBeTrue();
    expect(timeline[0]?.title).toBe('Call');
  });
});
