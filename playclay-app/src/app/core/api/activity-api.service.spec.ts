import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ActivityApiService } from './activity-api.service';

describe('ActivityApiService', () => {
  let service: ActivityApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ActivityApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('maps Postman-shaped activity records', () => {
    let result: { activities: unknown[]; total: number } | undefined;
    service.list('org-1', 'lead-1', 'tok').subscribe((r) => (result = r));

    const req = httpMock.expectOne(
      (r) =>
        r.url === environment.playclayActivityUrl &&
        r.params.get('orgId') === 'org-1' &&
        r.params.get('leadId') === 'lead-1',
    );
    expect(req.request.headers.get('authorization')).toBe('tok');
    req.flush({
      statusCode: 1000,
      statusDescription: 'Success',
      records: [
        {
          _id: 'a1',
          activity_type: 'Call',
          description: 'Connect next week',
          lead_id: 'lead-1',
          start_date: '2026-12-16T00:00:00.000Z',
          start_time: '10:41',
        },
      ],
    });

    expect(result?.total).toBe(1);
    expect(result?.activities[0]).toEqual(
      jasmine.objectContaining({ _id: 'a1', activity_type: 'Call', lead_id: 'lead-1' }),
    );
  });
});
