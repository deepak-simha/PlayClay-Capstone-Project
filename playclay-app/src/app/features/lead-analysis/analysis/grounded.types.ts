export interface GroundedStatement {
  text: string;
  sourceRefs: string[];
}

export interface AiSummaryResult {
  enoughData: boolean;
  statements: GroundedStatement[];
  wordCount: number;
  /** Set when the AI call failed, as opposed to the lead lacking data. */
  unavailableMessage?: string;
}

export interface RiskItem {
  id: string;
  text: string;
  sourceRefs: string[];
}

export interface RisksGapsResult {
  risks: RiskItem[];
  noneFound: boolean;
  unavailableMessage?: string;
}

export interface NextActionResult {
  enoughData: boolean;
  actionId: string | null;
  actionLabel: string | null;
  reason: GroundedStatement | null;
  unavailableMessage?: string;
}

export interface NextActionDecision {
  leadId: string;
  decision: 'accept' | 'dismiss';
  suggestedActionId: string;
  decidedAt: string;
  userName: string;
}
