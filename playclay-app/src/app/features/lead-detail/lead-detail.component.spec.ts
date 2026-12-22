import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LeadDetailFacade } from '../../core/api/lead-detail.facade';
import { AuthService } from '../../core/auth/auth.service';
import { PlayClayApiError } from '../../core/errors/playclay-api.error';
import { LeadDetailComponent } from './lead-detail.component';

describe('LeadDetailComponent', () => {
  let fixture: ComponentFixture<LeadDetailComponent>;
  let facade: jasmine.SpyObj<LeadDetailFacade>;

  beforeEach(async () => {
    facade = jasmine.createSpyObj('LeadDetailFacade', ['load']);
    const auth = jasmine.createSpyObj('AuthService', ['getUserName', 'logout']);
    auth.getUserName.and.returnValue('rep@example.com');

    await TestBed.configureTestingModule({
      imports: [LeadDetailComponent],
      providers: [
        provideRouter([]),
        { provide: LeadDetailFacade, useValue: facade },
        { provide: AuthService, useValue: auth },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => '6b215a4a01d08a0002fa377e' } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LeadDetailComponent);
  });

  it('renders Postman-shaped lead details and Analyse lead (R8/R10)', () => {
    facade.load.and.returnValue(
      of({
        lead: {
          _id: '6b215a4a01d08a0002fa377e',
          lead_name: 'Sam Draft',
          company: 'fr',
          email: '',
          phone: '',
          lead_status: 'New',
          owner: [{ owner_name: 'vineeth bejugam' }],
          created_date: '2026-12-15T15:18:33.597Z',
        },
        activities: [
          {
            _id: 'a1',
            activity_type: 'Call',
            description: 'Connect next week',
            start_date: '2026-12-16T00:00:00.000Z',
            start_time: '10:41',
            is_closed: false,
            is_active: true,
          },
        ],
        activityError: null,
      }),
    );

    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Sam Draft');
    expect(text).toContain('fr');
    expect(text).toContain('vineeth bejugam');
    expect(text).toContain('Analyse lead');
    expect(text).toContain('Connect next week');
    expect(text).toContain('New');
    expect(text).toContain('Open');
    expect(text).toContain('Working');
    expect(text).toContain('Converted');
    expect(text).toContain('Not Converted');
    const path = elStatusPath(fixture);
    expect(path).toBeTruthy();
    expect(path!.querySelector('li.current')?.textContent?.trim()).toBe('New');
    expect(text).toContain('Company');
    expect(text).toContain('Email');
    expect(text).toContain('Second email');
    expect(text).toContain('— not set');
    expect(text).toContain('Hide empty fields');
    expect(text).toContain('Nothing scheduled.');
    expect(text).not.toContain('Log activity');
    expect(text).not.toContain('New quote');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a.primary')?.textContent?.trim()).toBe('Analyse lead');
    // R9: no Convert/Edit action controls (status path may still say "Converted")
    expect(Array.from(el.querySelectorAll('button, a')).map((n) => n.textContent?.trim())).not.toContain(
      'Convert',
    );
    expect(Array.from(el.querySelectorAll('button, a')).map((n) => n.textContent?.trim())).not.toContain(
      'Edit',
    );
  });

  it('states there is no activity when the lead has none (DEF-013 / R8.AC2)', () => {
    facade.load.and.returnValue(
      of({
        lead: {
          _id: 'L1',
          lead_name: 'Sam Draft',
          company: 'fr',
          lead_status: 'Working',
          created_date: '2026-12-15T15:18:33.597Z',
        },
        activities: [],
        activityError: null,
      }),
    );
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No activity yet');
    expect(text).toContain('Lead created');
    const path = elStatusPath(fixture);
    expect(path?.querySelector('li.current')?.textContent?.trim()).toBe('Working');
  });

  it('shows timeline API error while keeping lead fields (R8.AC3)', () => {
    facade.load.and.returnValue(
      of({
        lead: {
          _id: 'L1',
          lead_name: 'Sam Draft',
          company: 'fr',
          lead_status: 'New',
          created_date: '2026-12-15T15:18:33.597Z',
        },
        activities: [],
        activityError: 'Activities timed out',
      }),
    );
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Sam Draft');
    expect(text).toContain('Activities timed out');
  });

  it('shows clear message when lead cannot be loaded (R6.AC2)', () => {
    facade.load.and.returnValue(throwError(() => new PlayClayApiError('Lead not found')));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Lead not found');
  });
});

function elStatusPath(fixture: ComponentFixture<LeadDetailComponent>): HTMLElement | null {
  return (fixture.nativeElement as HTMLElement).querySelector('ol.status-path');
}
