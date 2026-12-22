import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AnalysisFacadeService } from './analysis/analysis-facade.service';
import { AnalysisPageComponent } from './analysis-page.component';

function analysisEntry(overrides: Record<string, unknown> = {}) {
  return {
    fromCache: false,
    entry: {
      leadId: '6b215a4a01d08a0002fa377e',
      generatedAt: '2026-12-18T10:00:00.000Z',
      icpRulesVersion: '1.0',
      leadUpdatedMarker: 'm',
      lead: {
        _id: '6b215a4a01d08a0002fa377e',
        lead_name: 'Sam Draft',
        company: 'fr',
        lead_status: 'New',
        created_date: '2026-12-15T15:18:33.597Z',
        owner: [{ owner_name: 'vineeth bejugam' }],
      },
      activities: [],
      activityError: null,
      snapshot: {
        status: 'New',
        source: '',
        owner: 'vineeth bejugam',
        ownerMissing: false,
        leadAgeDays: 3,
        completenessPercent: 40,
        missingFields: ['email', 'phone'],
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
      nextAction: {
        enoughData: true,
        actionId: 'call',
        actionLabel: 'Call the lead',
        reason: { text: 'No recent contact.', sourceRefs: ['activity'] },
      },
      ...overrides,
    },
  };
}

describe('AnalysisPageComponent', () => {
  let fixture: ComponentFixture<AnalysisPageComponent>;
  let analysisFacade: jasmine.SpyObj<AnalysisFacadeService>;
  let auth: jasmine.SpyObj<AuthService>;

  async function setup(loadResult = analysisEntry()) {
    analysisFacade = jasmine.createSpyObj('AnalysisFacadeService', ['load']);
    analysisFacade.load.and.returnValue(of(loadResult));
    auth = jasmine.createSpyObj('AuthService', ['getUserName', 'logout']);
    auth.getUserName.and.returnValue('rep@example.com');

    await TestBed.configureTestingModule({
      imports: [AnalysisPageComponent],
      providers: [
        provideRouter([]),
        { provide: AnalysisFacadeService, useValue: analysisFacade },
        { provide: AuthService, useValue: auth },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => '6b215a4a01d08a0002fa377e' } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalysisPageComponent);
    fixture.detectChanges();
  }

  it('shows all six named sections with lead context (R11.AC1)', async () => {
    await setup();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Lead Analysis');
    expect(text).toContain('Sam Draft');
    expect(text).toContain('Snapshot');
    expect(text).toContain('Fit');
    expect(text).toContain('Activity');
    expect(text).toContain('AI summary');
    expect(text).toContain('Risks and gaps');
    expect(text).toContain('Next best action');
    expect(text).toContain('ICP rules: 1.0');
    expect(text).not.toContain('stub — T10');
    expect(text).not.toContain('AI sections land in later tasks');
    expect(text).toContain('Accept');
    expect(text).toContain('Dismiss');
  });

  it('keeps other sections when one AI section has no data (R21.AC1)', async () => {
    await setup(
      analysisEntry({
        summary: {
          enoughData: false,
          statements: [],
          wordCount: 0,
          unavailableMessage: undefined,
        },
        risks: { risks: [], noneFound: true },
      }),
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Not enough data for an AI summary');
    expect(text).toContain('Snapshot');
    expect(text).toContain('Fit');
    expect(text).toContain('Activity');
    expect(text).toContain('Risks and gaps');
    expect(text).toContain('Next best action');
    expect(text).toContain('Call the lead');
  });

  it('shows error in one section without blocking others (R21.AC2)', async () => {
    await setup(
      analysisEntry({
        summary: {
          enoughData: false,
          statements: [],
          wordCount: 0,
          unavailableMessage: 'AI summary failed',
        },
        risks: { risks: [], noneFound: true },
        nextAction: {
          enoughData: true,
          actionId: 'call',
          actionLabel: 'Call the lead',
          reason: { text: 'No recent contact.', sourceRefs: ['activity'] },
        },
      }),
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('AI summary failed');
    expect(text).toContain('Snapshot');
    expect(text).toContain('40% complete');
    expect(text).toContain('Call the lead');
  });

  it('names missing activity data on AI sections when the activity fetch failed (R22.AC3)', async () => {
    await setup(
      analysisEntry({
        activityError: 'Activities unavailable',
        summary: {
          enoughData: true,
          statements: [{ text: 'Sam is New.', sourceRefs: ['lead_status'] }],
          wordCount: 3,
        },
      }),
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Activities unavailable');
    expect(text).toContain('Activity data was missing.');
    expect(text).toContain('Sam is New.');
  });

  it('names the source field on AI summary, risks, and next action (DEF-006 / R-AI1)', async () => {
    await setup(
      analysisEntry({
        summary: {
          enoughData: true,
          statements: [{ text: 'Sam is New.', sourceRefs: ['lead_status'] }],
          wordCount: 3,
        },
        risks: {
          noneFound: false,
          risks: [
            {
              id: 'no-owner',
              text: 'No owner is assigned on this lead.',
              sourceRefs: ['owner'],
            },
          ],
        },
        nextAction: {
          enoughData: true,
          actionId: 'schedule_first_call',
          actionLabel: 'Schedule first call',
          reason: { text: 'New lead.', sourceRefs: ['lead_status'] },
        },
      }),
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('lead_status');
    expect(text).toContain('owner');
    expect(text).not.toContain('Lead field');
    const chips = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.chip'),
    ).map((el) => el.textContent?.trim());
    expect(chips).toContain('lead_status');
    expect(chips).toContain('owner');
    expect(chips).not.toContain('Risk');
  });

  it('lists every activity on the analysis timeline (DEF-008 / R14.AC1)', async () => {
    const timeline = Array.from({ length: 9 }, (_, i) => ({
      key: `a${i}`,
      kind: 'activity' as const,
      title: `Call ${i + 1}`,
      subtitle: '',
      dateLabel: '16 Dec',
      monthLabel: 'December 2026',
    }));
    await setup(
      analysisEntry({
        activity: {
          empty: false,
          timeline,
          trends: [],
        },
      }),
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Call 1');
    expect(text).toContain('Call 9');
  });

  it('exposes Sign out on analysis (R4.AC1 / T20)', async () => {
    await setup();
    const btn = (fixture.nativeElement as HTMLElement).querySelector(
      'button.sign-out',
    ) as HTMLButtonElement | null;
    expect(btn).toBeTruthy();
    btn!.click();
    expect(auth.logout).toHaveBeenCalled();
  });
});
