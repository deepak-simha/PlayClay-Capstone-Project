import { SnapshotService } from './snapshot.service';

describe('SnapshotService', () => {
  const service = new SnapshotService();

  it('reports 100% when all completeness fields are filled (R12.AC1)', () => {
    const result = service.compute({
      email: 'a@b.com',
      enquiry_source: 'Email',
      rating: 'Hot',
      company: 'Acme',
      lead_status: 'New',
      owner: [{ owner_name: 'Rep' }],
      created_date: new Date().toISOString(),
    });
    expect(result.completenessPercent).toBe(100);
    expect(result.missingFields).toEqual([]);
  });

  it('names missing completeness fields (R12.AC2)', () => {
    const result = service.compute({ lead_status: 'New', company: 'fr' });
    expect(result.completenessPercent).toBeLessThan(100);
    expect(result.missingFields).toContain('Email');
    expect(result.missingFields).toContain('Rating');
  });
});
