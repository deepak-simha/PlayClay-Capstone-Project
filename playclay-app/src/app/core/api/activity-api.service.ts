import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlayClayErrorMapper } from '../errors/playclay-error.mapper';
import { PlayClayEnvelope } from '../models/playclay-envelope';
import { PlayClayActivity } from '../models/activity.model';

export interface ActivityListResult {
  activities: PlayClayActivity[];
  total: number;
}

@Injectable({ providedIn: 'root' })
export class ActivityApiService {
  private readonly http = inject(HttpClient);

  private get base(): string {
    return environment.bffBaseUrl.replace(/\/$/, '');
  }

  list(
    leadId: string,
    options: { offset?: number; limit?: number } = {},
  ): Observable<ActivityListResult> {
    const offset = options.offset ?? 0;
    const limit = options.limit ?? 100;
    const params = new HttpParams()
      .set('leadId', leadId)
      .set('offset', String(offset))
      .set('limit', String(limit));

    return this.http
      .get<PlayClayEnvelope<PlayClayActivity>>(`${this.base}/v1/activity`, {
        params,
        withCredentials: true,
      })
      .pipe(
        map((envelope) => {
          PlayClayErrorMapper.assertSuccess(envelope);
          return {
            activities: envelope.records ?? [],
            total: envelope.total ?? envelope.records?.length ?? 0,
          };
        }),
        catchError((err) => throwError(() => PlayClayErrorMapper.fromHttp(err))),
      );
  }
}
