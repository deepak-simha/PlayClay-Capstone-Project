import { Injectable } from '@angular/core';
import { NextActionDecision } from './grounded.types';

const STORAGE_PREFIX = 'playclay:next-action-decision:';

@Injectable({ providedIn: 'root' })
export class NextActionDecisionService {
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
        !parsed.decidedAt
      ) {
        return null;
      }
      return {
        leadId: parsed.leadId,
        decision: parsed.decision,
        suggestedActionId: parsed.suggestedActionId,
        decidedAt: parsed.decidedAt,
      };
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
    };
    localStorage.setItem(STORAGE_PREFIX + leadId, JSON.stringify(payload));
    return payload;
  }
}
