import { TestBed } from '@angular/core/testing';
import { AnalysisCacheService } from './analysis-cache.service';
import { AnalysisCacheEntry } from './analysis-cache.types';

function sampleEntry(overrides: Partial<AnalysisCacheEntry> = {}): AnalysisCacheEntry {
  return {
    leadId: 'L1',
    generatedAt: new Date().toISOString(),
    icpRulesVersion: '1.0',
    leadUpdatedMarker: 'marker-a',
    lead: { _id: 'L1', lead_name: 'Sam' },
    activities: [],
    activityError: null,
    snapshot: {
      status: 'New',
      source: '',
      owner: '',
      ownerMissing: true,
      leadAgeDays: 1,
      completenessPercent: 0,
      missingFields: ['email'],
      fields: [],
    },
    fit: {
      version: '1.0',
      scorePercent: null,
      band: 'Not enough data',
      criteria: [],
      unavailable: [],
    },
    activity: {
      empty: true,
      timeline: [],
      trends: [],
    },
    summary: { enoughData: false, statements: [], wordCount: 0 },
    risks: { risks: [], noneFound: true },
    nextAction: { enoughData: false, actionId: null, actionLabel: null, reason: null },
    ...overrides,
  };
}

describe('AnalysisCacheService', () => {
  let service: AnalysisCacheService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(AnalysisCacheService);
  });

  afterEach(() => localStorage.clear());

  it('stores and reads analysis metadata (R20.AC1)', () => {
    const entry = sampleEntry();
    service.set(entry);
    const loaded = service.get('L1');
    expect(loaded?.generatedAt).toBe(entry.generatedAt);
    expect(loaded?.icpRulesVersion).toBe('1.0');
  });

  it('treats warm cache as fresh', () => {
    const entry = sampleEntry();
    expect(service.isFresh(entry, 'marker-a')).toBeTrue();
  });

  it('is stale when leadUpdatedMarker changes', () => {
    const entry = sampleEntry();
    expect(service.isFresh(entry, 'marker-b')).toBeFalse();
  });

  it('is stale when older than cache window', () => {
    const old = sampleEntry({
      generatedAt: new Date(Date.now() - 16 * 60 * 1000).toISOString(),
    });
    expect(service.isFresh(old, 'marker-a')).toBeFalse();
  });

  it('rejects blobs that would include modelId / promptVersion (Q10)', () => {
    expect(() =>
      service.set({
        ...sampleEntry(),
        modelId: 'x',
      } as AnalysisCacheEntry & { modelId: string }),
    ).toThrow();
  });

  it('shows new ICP version on a new analysis (R20.AC2)', () => {
    service.set(sampleEntry({ icpRulesVersion: '1.0' }));
    service.set(sampleEntry({ icpRulesVersion: '1.1', generatedAt: new Date().toISOString() }));
    expect(service.get('L1')?.icpRulesVersion).toBe('1.1');
  });
});
