import { PlayClayActivity } from '../../../core/models/activity.model';
import { PlayClayLead } from '../../../core/models/lead.model';
import { ActivityAnalysisResult } from './activity-analysis.service';
import { FitResult } from './fit.service';
import {
  AiSummaryResult,
  NextActionResult,
  RisksGapsResult,
} from './grounded.types';
import { SnapshotResult } from './snapshot.service';

/**
 * Browser cache blob per lead (R20 / NFR1 / ADR-3).
 * Metadata only: generatedAt, icpRulesVersion, leadUpdatedMarker — never modelId / promptVersion (Q10).
 */
export interface AnalysisCacheEntry {
  leadId: string;
  generatedAt: string;
  icpRulesVersion: string;
  leadUpdatedMarker: string;
  lead: PlayClayLead;
  activities: PlayClayActivity[];
  activityError: string | null;
  snapshot: SnapshotResult;
  fit: FitResult;
  activity: ActivityAnalysisResult;
  summary: AiSummaryResult;
  risks: RisksGapsResult;
  nextAction: NextActionResult;
}

export interface AnalysisLoadResult {
  fromCache: boolean;
  entry: AnalysisCacheEntry;
}
