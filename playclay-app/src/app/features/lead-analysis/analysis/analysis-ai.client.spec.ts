import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AnalysisAiClient } from './analysis-ai.client';

describe('AnalysisAiClient', () => {
  let client: AnalysisAiClient;
  let httpMock: HttpTestingController;
  const base = environment.bffBaseUrl.replace(/\/$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    client = TestBed.inject(AnalysisAiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('posts preview-input to BFF with credentials (R-AI6)', () => {
    client.previewInput({ leadId: 'L1', lead: { email: 'x' } }).subscribe();
    const req = httpMock.expectOne(`${base}/v1/analysis/preview-input`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body.leadId).toBe('L1');
    req.flush({ status: 'ok', input: { lead: {} } });
  });

  it('maps summary ok / unavailable (not Bedrock URL)', () => {
    let outcome: { status: string } | undefined;
    client.summary({ leadId: 'L1' }).subscribe((r) => (outcome = r));
    const req = httpMock.expectOne(`${base}/v1/analysis/summary`);
    expect(req.request.url).not.toContain('bedrock');
    expect(req.request.url).not.toContain('amazonaws.com');
    req.flush({
      status: 'ok',
      data: { enoughData: false, statements: [], wordCount: 0 },
    });
    expect(outcome?.status).toBe('ok');
  });
});
