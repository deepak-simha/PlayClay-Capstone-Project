/**
 * Local / default environment.
 * SPA talks only to the Capstone BFF (ADR-13 / R23). Never put AWS or PlayClay tokens here.
 */
export const environment = {
  production: false,
  /** Capstone BFF base URL (T29). All auth / leads / activity / analysis go here. */
  bffBaseUrl: 'http://localhost:3000',
  /** When true, AI sections call Capstone BFF → Bedrock (T30). */
  enableAnalysisAi: true,
  /** SPA → BFF timeout in ms (DEF-004). */
  requestTimeoutMs: 30_000,
};
