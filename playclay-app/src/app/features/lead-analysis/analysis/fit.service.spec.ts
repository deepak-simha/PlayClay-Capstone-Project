import { FitService } from './fit.service';

describe('FitService', () => {
  const service = new FitService();

  it('matches the requirements example score (~73.5% Strong fit)', () => {
    const result = service.compute({
      industry: 'Manufacturing',
      title: 'Sales Manager',
      enquiry_source: 'Webinar',
      lead_status: 'Working',
    });
    expect(result.scorePercent).toBe(73.5);
    expect(result.band).toBe('Strong fit');
  });

  it('shows Not available for company size and country (R13.AC3)', () => {
    const result = service.compute({ industry: 'Manufacturing' });
    expect(result.unavailable.map((u) => u.label)).toEqual(['Company size', 'Country']);
  });
});
