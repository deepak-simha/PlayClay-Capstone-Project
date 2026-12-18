/**
 * Local / default environment.
 * Do not commit real Cognito pool IDs or secrets — inject via CI for staging (design.md §5).
 */
export const environment = {
  production: false,
  /** PlayClay Login API base (API_docs) */
  playclayLoginUrl:
    'https://api.devfocal.net/dev/baton/auth/playclay/login/v1',
  /** PlayClay Leads API base */
  playclayLeadsUrl:
    'https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/leads',
  /** PlayClay Activity API base */
  playclayActivityUrl:
    'https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/activity',
  /** Bedrock Runtime region — set for AI tasks (T15); placeholder for T1 */
  bedrockRegion: 'us-east-1',
  /**
   * Cognito identity pool id for temporary Bedrock credentials (ADR-11).
   * Leave empty locally until Q17 pool is provisioned; never commit secrets.
   */
  cognitoIdentityPoolId: '',
  /** Optional: disable AI in local dev */
  enableAnalysisAi: false,
};
