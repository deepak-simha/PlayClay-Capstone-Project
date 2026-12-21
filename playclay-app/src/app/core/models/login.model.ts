/** BFF login request body (proxied to PlayClay by the Capstone BFF). */
export interface BffLoginRequest {
  userName: string;
  password: string;
  isEncrypted?: boolean;
}

/** Successful BFF login JSON — never includes cognitoToken (US-14.AC3). */
export interface BffLoginResponse {
  status: 'ok' | 'error';
  userName?: string;
  organizationId?: string;
  message?: string;
  statusCode?: number;
}

export interface BffSessionResponse {
  authenticated: boolean;
  userName?: string;
  organizationId?: string;
}

/** Normalized session fields used by AuthService (no PlayClay token in the SPA). */
export interface PlayClayLoginRecord {
  organizationId: string;
  userName?: string;
}
