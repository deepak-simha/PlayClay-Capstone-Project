import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import duplicateRules from '../../../../assets/config/duplicate-rules.json';
import { LeadApiService } from '../../../core/api/lead-api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { PlayClayLead, displayOrBlank, leadRouteId } from '../../../core/models/lead.model';

export interface DuplicateCheckResult {
  isDuplicateFlag: boolean;
  possibleDuplicate: boolean;
  matchedLeadIds: string[];
  sourceRefs: string[];
}

@Injectable({ providedIn: 'root' })
export class DuplicateCheckService {
  private readonly leadsApi = inject(LeadApiService);
  private readonly auth = inject(AuthService);

  check(lead: PlayClayLead): Observable<DuplicateCheckResult> {
    if (lead.is_duplicate === true || lead.is_duplicate === 'true') {
      return of({
        isDuplicateFlag: true,
        possibleDuplicate: false,
        matchedLeadIds: [],
        sourceRefs: ['is_duplicate'],
      });
    }

    const email = this.normalizeEmail(lead.email);
    const phone = this.normalizePhone(lead.phone);
    if (duplicateRules.requireBothFields && (!email || !phone)) {
      return of({
        isDuplicateFlag: false,
        possibleDuplicate: false,
        matchedLeadIds: [],
        sourceRefs: [],
      });
    }

    const orgId = this.auth.getOrganizationId();
    const token = this.auth.getToken();
    if (!orgId || !token) {
      return of({
        isDuplicateFlag: false,
        possibleDuplicate: false,
        matchedLeadIds: [],
        sourceRefs: [],
      });
    }

    const currentId = leadRouteId(lead);
    // Bound scan: first page only for local/capstone performance (full org scan is T18 stretch).
    return this.leadsApi.list(orgId, token, { offset: 0, limit: 30 }).pipe(
      map((result) => {
        const matched = result.leads
          .filter((other) => leadRouteId(other) !== currentId)
          .filter((other) => {
            const otherEmail = this.normalizeEmail(other.email);
            const otherPhone = this.normalizePhone(other.phone);
            return otherEmail === email && otherPhone === phone;
          })
          .map((other) => leadRouteId(other))
          .filter(Boolean);

        return {
          isDuplicateFlag: false,
          possibleDuplicate: matched.length > 0,
          matchedLeadIds: matched,
          sourceRefs: matched.length ? ['email', 'phone'] : [],
        };
      }),
      catchError(() =>
        of({
          isDuplicateFlag: false,
          possibleDuplicate: false,
          matchedLeadIds: [],
          sourceRefs: [],
        }),
      ),
    );
  }

  private normalizeEmail(value: unknown): string {
    return displayOrBlank(value).toLowerCase();
  }

  private normalizePhone(value: unknown): string {
    return displayOrBlank(value).replace(/\D/g, '');
  }
}
