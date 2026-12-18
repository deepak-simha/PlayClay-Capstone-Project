import { AiSummaryService } from './ai-summary.service';

describe('AiSummaryService', () => {
  const service = new AiSummaryService();

  it('builds a grounded summary with sources (R16.AC1)', () => {
    const result = service.compute(
      {
        lead_name: 'Sam Draft',
        lead_status: 'New',
        company: 'Infotech Ltd',
        enquiry_source: 'Advertisement',
        owner: [{ owner_name: 'vineeth bejugam' }],
      },
      [{ activity_type: 'Call', description: 'Connect next week', start_date: '2026-12-16T00:00:00.000Z' }],
    );
    expect(result.enoughData).toBeTrue();
    expect(result.wordCount).toBeLessThanOrEqual(120);
    expect(result.statements.every((s) => s.sourceRefs.length > 0)).toBeTrue();
  });

  it('says not enough data when facts are sparse (R16.AC3)', () => {
    const result = service.compute({}, []);
    expect(result.enoughData).toBeFalse();
  });
});
