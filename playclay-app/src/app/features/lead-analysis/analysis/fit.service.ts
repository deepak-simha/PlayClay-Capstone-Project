import { Injectable } from '@angular/core';
import icpRules from '../../../../assets/config/icp-rules-v1.0.json';
import { PlayClayLead, displayOrBlank } from '../../../core/models/lead.model';

export type FitMatchResult = 'Match' | 'Partial' | 'No match' | 'Not available' | 'Missing';

export interface FitCriterionResult {
  id: string;
  label: string;
  weight: number;
  value: string;
  result: FitMatchResult;
  points: number;
  included: boolean;
}

export interface FitResult {
  version: string;
  scorePercent: number | null;
  band: string;
  criteria: FitCriterionResult[];
  unavailable: Array<{ id: string; label: string; result: 'Not available' }>;
}

@Injectable({ providedIn: 'root' })
export class FitService {
  readonly rulesVersion = icpRules.version;

  compute(lead: PlayClayLead): FitResult {
    const criteria: FitCriterionResult[] = icpRules.criteria.map((criterion) => {
      const value = this.readValue(lead, criterion.fields);
      if (!value) {
        return {
          id: criterion.id,
          label: criterion.label,
          weight: criterion.weight,
          value: '',
          result: 'Missing' as const,
          points: 0,
          included: false,
        };
      }
      const result = this.classify(value, criterion.match, criterion.partial, criterion.noMatch);
      const multiplier = result === 'Match' ? 1 : result === 'Partial' ? 0.5 : 0;
      return {
        id: criterion.id,
        label: criterion.label,
        weight: criterion.weight,
        value,
        result,
        points: criterion.weight * multiplier,
        included: true,
      };
    });

    const included = criteria.filter((c) => c.included);
    const points = included.reduce((sum, c) => sum + c.points, 0);
    const weight = included.reduce((sum, c) => sum + c.weight, 0);
    const scorePercent = weight === 0 ? null : Math.round((points / weight) * 1000) / 10;
    const band =
      scorePercent === null
        ? 'Not enough data'
        : (icpRules.bands.find((b) => scorePercent >= b.minPercent)?.label ?? 'Weak fit');

    return {
      version: icpRules.version,
      scorePercent,
      band,
      criteria,
      unavailable: icpRules.unavailableCriteria.map((c) => ({
        id: c.id,
        label: c.label,
        result: 'Not available' as const,
      })),
    };
  }

  private readValue(lead: PlayClayLead, fields: string[]): string {
    for (const key of fields) {
      const value = displayOrBlank(lead[key]);
      if (value) {
        return value;
      }
    }
    return '';
  }

  private classify(
    value: string,
    match: string[],
    partial: string[],
    noMatch: string[],
  ): FitMatchResult {
    if (this.hits(value, match)) {
      return 'Match';
    }
    if (this.hits(value, partial)) {
      return 'Partial';
    }
    if (this.hits(value, noMatch)) {
      return 'No match';
    }
    return 'No match';
  }

  private hits(value: string, options: string[]): boolean {
    const normalized = value.toLowerCase();
    return options.some((option) => {
      const opt = option.toLowerCase();
      return normalized === opt || normalized.includes(opt) || opt.includes(normalized);
    });
  }
}
