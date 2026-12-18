export interface GroundedStatement {
  text: string;
  sourceRefs: string[];
}

export interface AiSummaryResult {
  enoughData: boolean;
  statements: GroundedStatement[];
  wordCount: number;
}

export interface RiskItem {
  id: string;
  text: string;
  sourceRefs: string[];
}

export interface RisksGapsResult {
  risks: RiskItem[];
  noneFound: boolean;
}

export interface NextActionResult {
  enoughData: boolean;
  actionId: string | null;
  actionLabel: string | null;
  reason: GroundedStatement | null;
}

export interface NextActionDecision {
  leadId: string;
  decision: 'accept' | 'dismiss';
  suggestedActionId: string;
  decidedAt: string;
  userName: string;
}
