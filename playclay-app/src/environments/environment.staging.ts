/**
 * Staging / GitHub Pages build. CI should substitute `bffBaseUrl` when the BFF host is known (Q18).
 * Do not commit secrets.
 */
export const environment = {
  production: true,
  /** Injected at CI deploy — placeholder only in git until Q18 */
  bffBaseUrl: '${BFF_BASE_URL}',
  enableAnalysisAi: true,
  requestTimeoutMs: 30_000,
};
