import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { PlayClayApiError } from '../errors/playclay-api.error';
import { ActivityApiService } from './activity-api.service';
import { LeadApiService } from './lead-api.service';
import { LeadDetailFacade } from './lead-detail.facade';

describe('LeadDetailFacade', () => {
  let facade: LeadDetailFacade;
  let leadsApi: jasmine.SpyObj<LeadApiService>;
  let activitiesApi: jasmine.SpyObj<ActivityApiService>;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    leadsApi = jasmine.createSpyObj('LeadApiService', ['getById']);
    activitiesApi = jasmine.createSpyObj('ActivityApiService', ['listAll']);
    auth = jasmine.createSpyObj('AuthService', ['isSignedIn']);
    auth.isSignedIn.and.returnValue(true);

    TestBed.configureTestingModule({
      providers: [
        LeadDetailFacade,
        { provide: LeadApiService, useValue: leadsApi },
        { provide: ActivityApiService, useValue: activitiesApi },
        { provide: AuthService, useValue: auth },
      ],
    });
    facade = TestBed.inject(LeadDetailFacade);
  });

  it('loads lead and activities together (R8.AC1)', () => {
    leadsApi.getById.and.returnValue(
      of({
        _id: '6b215a4a01d08a0002fa377e',
        lead_name: 'Sam Draft',
        company: 'fr',
        lead_status: 'New',
      }),
    );
    activitiesApi.listAll.and.returnValue(
      of({
        activities: [{ _id: 'a1', activity_type: 'Call', description: 'Connect next week' }],
        total: 1,
      }),
    );

    let result: unknown;
    facade.load('6b215a4a01d08a0002fa377e').subscribe((r) => (result = r));

    expect(leadsApi.getById).toHaveBeenCalledWith('6b215a4a01d08a0002fa377e');
    expect(activitiesApi.listAll).toHaveBeenCalledWith('6b215a4a01d08a0002fa377e');
    expect(result).toEqual(
      jasmine.objectContaining({
        lead: jasmine.objectContaining({ lead_name: 'Sam Draft' }),
        activities: [jasmine.objectContaining({ activity_type: 'Call' })],
        activityError: null,
      }),
    );
  });

  it('keeps lead when activities fail (R8.AC3)', () => {
    leadsApi.getById.and.returnValue(of({ _id: 'L1', lead_name: 'Sam Draft' }));
    activitiesApi.listAll.and.returnValue(
      throwError(() => new PlayClayApiError('Activities unavailable')),
    );

    let result: { activityError: string | null; lead: { lead_name?: string } } | undefined;
    facade.load('L1').subscribe((r) => (result = r));

    expect(result?.lead.lead_name).toBe('Sam Draft');
    expect(result?.activityError).toBe('Activities unavailable');
  });

  it('surfaces lead-not-found style errors (R6.AC2)', () => {
    leadsApi.getById.and.returnValue(throwError(() => new PlayClayApiError('Lead not found')));

    let message = '';
    facade.load('missing').subscribe({
      error: (e: Error) => (message = e.message),
    });
    expect(message).toBe('Lead not found');
  });
});
