/** Shared PlayClay response envelope (API_docs). */
export interface PlayClayEnvelope<T = unknown> {
  statusCode: number | string;
  statusDescription?: string;
  records?: T[];
  total?: number;
}

export const PLAYCLAY_SUCCESS_CODE = 1000;
