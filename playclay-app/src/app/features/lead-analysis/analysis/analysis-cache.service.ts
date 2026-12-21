import { Injectable } from '@angular/core';
import analysisDefaults from '../../../../assets/config/analysis-defaults.json';
import { AnalysisCacheEntry } from './analysis-cache.types';

const STORAGE_PREFIX = 'playclay:analysis:v2:';

/**
 * Per-lead analysis cache in localStorage (ADR-3). No secrets / no PlayClay tokens.
 */
@Injectable({ providedIn: 'root' })
export class AnalysisCacheService {
  private readonly staleMs = analysisDefaults.cacheStaleMinutes * 60 * 1000;

  get(leadId: string): AnalysisCacheEntry | null {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + leadId);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as AnalysisCacheEntry;
      if (!this.isValidEntry(parsed, leadId)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  set(entry: AnalysisCacheEntry): void {
    if ('modelId' in (entry as object) || 'promptVersion' in (entry as object)) {
      throw new Error('Analysis cache must not store modelId or promptVersion');
    }
    localStorage.setItem(STORAGE_PREFIX + entry.leadId, JSON.stringify(entry));
  }

  clear(leadId: string): void {
    localStorage.removeItem(STORAGE_PREFIX + leadId);
  }

  isFresh(entry: AnalysisCacheEntry, leadUpdatedMarker: string): boolean {
    if (entry.leadUpdatedMarker !== leadUpdatedMarker) {
      return false;
    }
    const generated = Date.parse(entry.generatedAt);
    if (Number.isNaN(generated)) {
      return false;
    }
    return Date.now() - generated < this.staleMs;
  }

  private isValidEntry(parsed: AnalysisCacheEntry, leadId: string): boolean {
    return (
      parsed?.leadId === leadId &&
      typeof parsed.generatedAt === 'string' &&
      typeof parsed.icpRulesVersion === 'string' &&
      typeof parsed.leadUpdatedMarker === 'string' &&
      parsed.lead != null &&
      parsed.snapshot != null &&
      parsed.fit != null
    );
  }
}
