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
 */
@Injectable({ providedIn: 'root' })
export class LeadDetailFacade {
  private readonly auth = inject(AuthService);
  private readonly leadsApi = inject(LeadApiService);
  private readonly activitiesApi = inject(ActivityApiService);

  load(leadId: string): Observable<LeadDetailLoadResult> {
    const orgId = this.auth.getOrganizationId();
    const token = this.auth.getToken();
    if (!orgId || !token) {
      return throwError(() => new PlayClayApiError('Session expired. Please sign in again.'));
    }

    return this.leadsApi.getById(orgId, leadId, token).pipe(
      switchMap((lead) =>
        this.activitiesApi.list(orgId, leadId, token).pipe(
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
