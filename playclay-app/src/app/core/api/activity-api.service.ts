import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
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

  list(
    orgId: string,
    leadId: string,
    token: string,
    options: { offset?: number; limit?: number } = {},
  ): Observable<ActivityListResult> {
    const offset = options.offset ?? 0;
    const limit = options.limit ?? 100;
    const params = new HttpParams()
      .set('orgId', orgId)
      .set('leadId', leadId)
      .set('offset', String(offset))
      .set('limit', String(limit))
      .set('includeTotal', 'true');

    return this.http
      .get<PlayClayEnvelope<PlayClayActivity>>(environment.playclayActivityUrl, {
        params,
        headers: new HttpHeaders({ authorization: token }),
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
