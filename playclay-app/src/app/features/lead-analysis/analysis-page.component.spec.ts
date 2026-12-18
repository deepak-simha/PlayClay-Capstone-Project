import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LeadDetailFacade } from '../../core/api/lead-detail.facade';
import { AuthService } from '../../core/auth/auth.service';
import { RisksGapsService } from './analysis/risks-gaps.service';
import { AnalysisPageComponent } from './analysis-page.component';

describe('AnalysisPageComponent', () => {
  let fixture: ComponentFixture<AnalysisPageComponent>;

  beforeEach(async () => {
    const facade = jasmine.createSpyObj('LeadDetailFacade', ['load']);
    facade.load.and.returnValue(
      of({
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
      }),
    );
    const auth = jasmine.createSpyObj('AuthService', ['getUserName', 'logout']);
    auth.getUserName.and.returnValue('rep@example.com');
    const risks = jasmine.createSpyObj('RisksGapsService', ['compute']);
    risks.compute.and.returnValue(of({ risks: [], noneFound: true }));

    await TestBed.configureTestingModule({
      imports: [AnalysisPageComponent],
      providers: [
        provideRouter([]),
        { provide: LeadDetailFacade, useValue: facade },
        { provide: AuthService, useValue: auth },
        { provide: RisksGapsService, useValue: risks },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => '6b215a4a01d08a0002fa377e' } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalysisPageComponent);
    fixture.detectChanges();
  });

  it('shows all six named sections with lead context (R11.AC1)', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Lead Analysis');
    expect(text).toContain('Sam Draft');
    expect(text).toContain('Snapshot');
    expect(text).toContain('Fit');
    expect(text).toContain('Activity');
    expect(text).toContain('AI summary');
    expect(text).toContain('Risks and gaps');
    expect(text).toContain('Next best action');
    expect(text).not.toContain('stub — T10');
    expect(text).not.toContain('AI sections land in later tasks');
    expect(text).toContain('Accept');
    expect(text).toContain('Dismiss');
  });
});

