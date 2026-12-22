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

  it('flags an empty ICP field as Missing and leaves it out of the score (Q-B6 / R13.AC2)', () => {
    const result = service.compute({
      industry: 'Manufacturing',
      title: 'Sales Manager',
      enquiry_source: 'Webinar',
      lead_status: 'Working',
    });
    const rating = result.criteria.find((c) => c.id === 'lead_rating');
    expect(rating?.result).toBe('Missing');
    expect(rating?.included).toBeFalse();
    expect(result.scorePercent).toBe(73.5);
  });

  it('shows Not available for company size and country (R13.AC3)', () => {
    const result = service.compute({ industry: 'Manufacturing' });
    expect(result.unavailable.map((u) => u.label)).toEqual(['Company size', 'Country']);
  });

  it('matches whole ICP values only, ignoring case (R13.AC4 / Q-B3)', () => {
    const matched = service.compute({ title: 'sales manager' });
    expect(matched.criteria.find((c) => c.id === 'buyer_role')?.result).toBe('Partial');

    const partialText = service.compute({ title: 'VP Sales' });
    expect(partialText.criteria.find((c) => c.id === 'buyer_role')?.result).toBe('No match');
  });

  it('scores a filled unknown value as No match and keeps it in the calculation (R13.AC5)', () => {
    const result = service.compute({ industry: 'Agriculture' });
    const industry = result.criteria.find((c) => c.id === 'industry');
    expect(industry?.result).toBe('No match');
    expect(industry?.included).toBeTrue();
    expect(result.scorePercent).toBe(0);
    expect(result.band).toBe('Weak fit');
  });

  it('uses Strong, Moderate and Weak fit bands (R13.AC6)', () => {
    const moderate = service.compute({
      industry: 'Retail',
      title: 'Sales Manager',
      enquiry_source: 'Webinar',
      lead_status: 'Open',
      rating: 'Warm',
    });
    expect(moderate.scorePercent).toBe(50);
    expect(moderate.band).toBe('Moderate fit');

    const weak = service.compute({
      industry: 'Government',
      title: 'Intern',
      enquiry_source: 'Cold call',
      lead_status: 'Unqualified',
      rating: 'Cold',
    });
    expect(weak.scorePercent).toBe(0);
    expect(weak.band).toBe('Weak fit');
  });
});
