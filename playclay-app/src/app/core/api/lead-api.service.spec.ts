import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { LeadApiService } from './lead-api.service';

describe('LeadApiService', () => {
  let service: LeadApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(LeadApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('maps list records and total', () => {
    let result: { leads: unknown[]; total: number } | undefined;
    service.list('org-1', 'token-xyz').subscribe((r) => (result = r));

    const req = httpMock.expectOne(
      (r) =>
        r.url === environment.playclayLeadsUrl &&
        r.params.get('orgId') === 'org-1' &&
        r.params.get('includeTotal') === 'true',
    );
    expect(req.request.headers.get('authorization')).toBe('token-xyz');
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

  it('getById uses limit=1 and leadId', () => {
    let lead: { _id?: string } | undefined;
    service.getById('org-1', 'L1', 'tok').subscribe((r) => (lead = r));

    const req = httpMock.expectOne(
      (r) =>
        r.params.get('leadId') === 'L1' &&
        r.params.get('limit') === '1' &&
        r.params.get('offset') === '0',
    );
    req.flush({
      statusCode: 1000,
      records: [{ _id: 'L1', lead_name: 'Acme' }],
    });
    expect(lead?._id).toBe('L1');
  });

  it('throws typed error when statusCode is not 1000', () => {
    let message = '';
    service.list('org-1', 'tok').subscribe({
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
});
