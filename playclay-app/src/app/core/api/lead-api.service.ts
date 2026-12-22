import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlayClayErrorMapper } from '../errors/playclay-error.mapper';
import { withRequestTimeout } from '../http/request-timeout';
import { PlayClayEnvelope } from '../models/playclay-envelope';
import { PlayClayLead } from '../models/lead.model';

export interface LeadListResult {
  leads: PlayClayLead[];
  total: number;
}

@Injectable({ providedIn: 'root' })
export class LeadApiService {
  private readonly http = inject(HttpClient);

  private get base(): string {
    return environment.bffBaseUrl.replace(/\/$/, '');
  }

  list(options: { offset?: number; limit?: number } = {}): Observable<LeadListResult> {
    const offset = options.offset ?? 0;
    const limit = options.limit ?? 30;
    const params = new HttpParams()
      .set('offset', String(offset))
      .set('limit', String(limit));

    return this.http
      .get<PlayClayEnvelope<PlayClayLead>>(`${this.base}/v1/leads`, {
        params,
        withCredentials: true,
      })
      .pipe(
        withRequestTimeout(),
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

  getById(leadId: string): Observable<PlayClayLead> {
    return this.http
      .get<PlayClayEnvelope<PlayClayLead>>(`${this.base}/v1/leads/${encodeURIComponent(leadId)}`, {
        withCredentials: true,
      })
      .pipe(
        withRequestTimeout(),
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
}
