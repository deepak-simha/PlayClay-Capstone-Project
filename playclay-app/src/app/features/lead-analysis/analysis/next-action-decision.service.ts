import { Injectable, inject } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { NextActionDecision } from './grounded.types';

const STORAGE_PREFIX = 'playclay:next-action-decision:';

@Injectable({ providedIn: 'root' })
export class NextActionDecisionService {
  private readonly auth = inject(AuthService);

  get(leadId: string): NextActionDecision | null {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + leadId);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as NextActionDecision;
      if (
        !parsed?.leadId ||
        !parsed.decision ||
        !parsed.suggestedActionId ||
        !parsed.decidedAt ||
        !parsed.userName
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  record(
    leadId: string,
    decision: 'accept' | 'dismiss',
    suggestedActionId: string,
  ): NextActionDecision {
    const payload: NextActionDecision = {
      leadId,
      decision,
      suggestedActionId,
      decidedAt: new Date().toISOString(),
      userName: this.auth.getUserName() ?? 'unknown',
    };
    localStorage.setItem(STORAGE_PREFIX + leadId, JSON.stringify(payload));
    return payload;
  }
}
