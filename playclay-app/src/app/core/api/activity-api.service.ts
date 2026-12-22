import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlayClayErrorMapper } from '../errors/playclay-error.mapper';
import { withRequestTimeout } from '../http/request-timeout';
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
        withRequestTimeout(),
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

  /** Page through every activity for this lead (DEF-015). */
  listAll(leadId: string, pageSize = 100): Observable<ActivityListResult> {
    const maxPages = 50;
    const loadPage = (
      offset: number,
      collected: PlayClayActivity[],
      pages: number,
    ): Observable<ActivityListResult> =>
      this.list(leadId, { offset, limit: pageSize }).pipe(
        switchMap((page) => {
          const activities = collected.concat(page.activities);
          const total = page.total;
          const done =
            page.activities.length === 0 ||
            page.activities.length < pageSize ||
            (total > 0 && activities.length >= total) ||
            pages + 1 >= maxPages;
          if (done) {
            return of({
              activities,
              total: total > 0 ? total : activities.length,
            });
          }
          return loadPage(offset + pageSize, activities, pages + 1);
        }),
      );

    return loadPage(0, [], 0);
  }
}
