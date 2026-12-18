/**
 * Staging build values — CI should replace cognitoIdentityPoolId via file replace
 * or build-time substitution. Do not commit production secrets.
 */
export const environment = {
  production: true,
  playclayLoginUrl:
    'https://api.devfocal.net/dev/baton/auth/playclay/login/v1',
  playclayLeadsUrl:
    'https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/leads',
  playclayActivityUrl:
    'https://ycf2a8ddeg.execute-api.ap-south-1.amazonaws.com/dev/playclay/activity',
  bedrockRegion: 'us-east-1',
  /** Injected at CI deploy — placeholder only in git */
  cognitoIdentityPoolId: '${COGNITO_IDENTITY_POOL_ID}',
  enableAnalysisAi: true,
};
