import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { LeadApiService } from './lead-api.service';

describe('LeadApiService', () => {
  let service: LeadApiService;
  let httpMock: HttpTestingController;
  const base = environment.bffBaseUrl.replace(/\/$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(LeadApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('maps list records and total via BFF', () => {
    let result: { leads: unknown[]; total: number } | undefined;
    service.list().subscribe((r) => (result = r));

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${base}/v1/leads` &&
        r.params.get('includeTotal') === null &&
        r.withCredentials === true,
    );
    expect(req.request.params.get('limit')).toBe('30');
    req.flush({
      statusCode: 1000,
      statusDescription: 'Success',
      records: [
        {
          _id: '6b215a4a01d08a0002fa377e',
          lead_name: 'Sam Draft',
          company: 'fr',
          email: '',
          phone: '',
          lead_status: 'New',
          owner: [{ owner_id: 900, owner_name: 'vineeth bejugam' }],
          created_date: '2026-12-15T15:18:33.597Z',
        },
      ],
      total: 1826,
    });

    expect(result?.total).toBe(1826);
    expect(result?.leads[0]).toEqual(
      jasmine.objectContaining({ _id: '6b215a4a01d08a0002fa377e', lead_name: 'Sam Draft' }),
    );
  });

  it('getById uses BFF path', () => {
    let lead: { _id?: string } | undefined;
    service.getById('L1').subscribe((r) => (lead = r));

    const req = httpMock.expectOne(`${base}/v1/leads/L1`);
    expect(req.request.withCredentials).toBeTrue();
    req.flush({
      statusCode: 1000,
      records: [{ _id: 'L1', lead_name: 'Acme' }],
    });
    expect(lead?._id).toBe('L1');
  });

  it('throws typed error when statusCode is not 1000', () => {
    let message = '';
    service.list().subscribe({
      error: (e: Error) => (message = e.message),
    });
    const req = httpMock.expectOne(() => true);
    req.flush({
      statusCode: 5000,
      statusDescription: 'Upstream failure',
      records: [],
    });
    expect(message).toBe('Upstream failure');
  });

  it('times out when the BFF does not answer (DEF-004 / R7.AC2)', fakeAsync(() => {
    let message = '';
    service.list().subscribe({
      error: (e: Error) => (message = e.message),
    });
    httpMock.expectOne(() => true);
    tick(environment.requestTimeoutMs);
    expect(message).toBe('Unable to reach the service');
  }));
});
