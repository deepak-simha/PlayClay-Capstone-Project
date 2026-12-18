export interface PlayClayLoginRequest {
  userName: string;
  password: string;
  isEncrypted: boolean;
  appName: string;
  channel: string;
}

/**
 * Login success body is flat (not wrapped in `records[]`) — see
 * `API_docs/QA_PlayClay_Login_Service.docx` §4.2.
 */
export interface PlayClayLoginResponse {
  statusCode: number | string;
  statusDescription?: string;
  cognitoToken?: string;
  organizationId?: string;
  userName?: string;
  firstName?: string;
  lastName?: string;
  userId?: number;
  customerId?: number;
  externalId?: string;
  active?: number;
  [key: string]: unknown;
}

/** Normalized session fields used by AuthService. */
export interface PlayClayLoginRecord {
  cognitoToken: string;
  organizationId: string;
  userName?: string;
}
