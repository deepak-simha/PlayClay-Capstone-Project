import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlayClayErrorMapper } from '../errors/playclay-error.mapper';
import { PlayClayEnvelope } from '../models/playclay-envelope';
import { PlayClayLead } from '../models/lead.model';

export interface LeadListResult {
  leads: PlayClayLead[];
  total: number;
}

@Injectable({ providedIn: 'root' })
export class LeadApiService {
  private readonly http = inject(HttpClient);

  list(
    orgId: string,
    token: string,
    options: { offset?: number; limit?: number } = {},
  ): Observable<LeadListResult> {
    const offset = options.offset ?? 0;
    const limit = options.limit ?? 30;
    const params = new HttpParams()
      .set('orgId', orgId)
      .set('offset', String(offset))
      .set('limit', String(limit))
      .set('includeTotal', 'true');

    return this.http
      .get<PlayClayEnvelope<PlayClayLead>>(environment.playclayLeadsUrl, {
        params,
        headers: this.authHeaders(token),
      })
      .pipe(
        map((envelope) => {
          PlayClayErrorMapper.assertSuccess(envelope);
          return {
            leads: envelope.records ?? [],
            total: envelope.total ?? envelope.records?.length ?? 0,
          };
        }),
        catchError((err) => throwError(() => PlayClayErrorMapper.fromHttp(err))),
      );
  }

  getById(orgId: string, leadId: string, token: string): Observable<PlayClayLead> {
    const params = new HttpParams()
      .set('orgId', orgId)
      .set('leadId', leadId)
      .set('offset', '0')
      .set('limit', '1');

    return this.http
      .get<PlayClayEnvelope<PlayClayLead>>(environment.playclayLeadsUrl, {
        params,
        headers: this.authHeaders(token),
      })
      .pipe(
        map((envelope) => {
          PlayClayErrorMapper.assertSuccess(envelope);
          const lead = envelope.records?.[0];
          if (!lead) {
            throw PlayClayErrorMapper.fromEnvelope({
              statusCode: envelope.statusCode,
              statusDescription: 'Lead not found',
              records: [],
            });
          }
          return lead;
        }),
        catchError((err) => throwError(() => PlayClayErrorMapper.fromHttp(err))),
      );
  }

  private authHeaders(token: string): HttpHeaders {
    // API_docs: raw cognitoToken in authorization (confirm Bearer with owner if needed)
    return new HttpHeaders({ authorization: token });
  }
}
