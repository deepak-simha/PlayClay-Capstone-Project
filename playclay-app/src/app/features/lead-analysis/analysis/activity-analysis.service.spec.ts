import { ActivityAnalysisService } from './activity-analysis.service';

describe('ActivityAnalysisService', () => {
  const service = new ActivityAnalysisService();

  function utcDaysAgo(days: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString();
  }

  it('counts cumulative UTC calendar-day windows (Q-B1 / Q-B4 / R14.AC3)', () => {
    const result = service.compute([
      { _id: 'c1', activity_type: 'Call', start_date: utcDaysAgo(10) },
      { _id: 'c2', activity_type: 'Call', start_date: utcDaysAgo(45) },
    ]);
    const calls = result.trends.find((row) => row.channel === 'calls');
    expect(calls?.d30).toBe(1);
    expect(calls?.d60).toBe(2);
    expect(calls?.d90).toBe(2);
  });
});
