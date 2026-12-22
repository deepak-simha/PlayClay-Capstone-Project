import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ActivityApiService } from './activity-api.service';

describe('ActivityApiService', () => {
  let service: ActivityApiService;
  let httpMock: HttpTestingController;
  const base = environment.bffBaseUrl.replace(/\/$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ActivityApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('maps Postman-shaped activity records via BFF', () => {
    let result: { activities: unknown[]; total: number } | undefined;
    service.list('lead-1').subscribe((r) => (result = r));

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${base}/v1/activity` &&
        r.params.get('leadId') === 'lead-1' &&
        r.withCredentials === true,
    );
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

  it('pages until every activity is loaded (DEF-015)', () => {
    let result: { activities: Array<{ _id?: string }>; total: number } | undefined;
    service.listAll('lead-1', 2).subscribe((r) => (result = r));

    const first = httpMock.expectOne(
      (r) =>
        r.url === `${base}/v1/activity` &&
        r.params.get('offset') === '0' &&
        r.params.get('limit') === '2',
    );
    first.flush({
      statusCode: 1000,
      total: 3,
      records: [
        { _id: 'a1', activity_type: 'Call' },
        { _id: 'a2', activity_type: 'Email' },
      ],
    });

    const second = httpMock.expectOne(
      (r) =>
        r.url === `${base}/v1/activity` &&
        r.params.get('offset') === '2' &&
        r.params.get('limit') === '2',
    );
    second.flush({
      statusCode: 1000,
      total: 3,
      records: [{ _id: 'a3', activity_type: 'Note' }],
    });

    expect(result?.total).toBe(3);
    expect(result?.activities.map((a) => a._id)).toEqual(['a1', 'a2', 'a3']);
  });
});
