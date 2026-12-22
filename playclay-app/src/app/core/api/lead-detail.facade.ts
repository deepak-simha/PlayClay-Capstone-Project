import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { PlayClayApiError } from '../errors/playclay-api.error';
import { PlayClayActivity } from '../models/activity.model';
import { PlayClayLead } from '../models/lead.model';
import { ActivityApiService } from './activity-api.service';
import { LeadApiService } from './lead-api.service';

export interface LeadDetailLoadResult {
  lead: PlayClayLead;
  activities: PlayClayActivity[];
  activityError: string | null;
}

/**
 * Loads lead + activities for Lead Details (T8).
 * Activity failures do not block lead fields (R8.AC3).
 * Auth is the BFF HttpOnly session (ADR-13).
 */
@Injectable({ providedIn: 'root' })
export class LeadDetailFacade {
  private readonly auth = inject(AuthService);
  private readonly leadsApi = inject(LeadApiService);
  private readonly activitiesApi = inject(ActivityApiService);

  load(leadId: string): Observable<LeadDetailLoadResult> {
    if (!this.auth.isSignedIn()) {
      return throwError(() => new PlayClayApiError('Session expired. Please sign in again.'));
    }

    return this.leadsApi.getById(leadId).pipe(
      switchMap((lead) =>
        this.activitiesApi.listAll(leadId).pipe(
          map((result) => ({
            lead,
            activities: result.activities,
            activityError: null as string | null,
          })),
          catchError((err: unknown) =>
            of({
              lead,
              activities: [] as PlayClayActivity[],
              activityError:
                err instanceof PlayClayApiError
                  ? err.message
                  : err instanceof Error
                    ? err.message
                    : 'Activities could not be loaded',
            }),
          ),
        ),
      ),
    );
  }
}
