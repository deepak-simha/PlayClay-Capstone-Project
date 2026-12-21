/** PlayClay Login request (API_docs). */
export interface PlayClayLoginRequest {
  userName: string;
  password: string;
  isEncrypted: boolean;
  appName: 'PlayClay';
  channel: 'Web';
}

/** Login success fields used by the BFF (root of response, not records[]). */
export interface PlayClayLoginSuccess {
  statusCode: number;
  statusDescription?: string;
  cognitoToken?: string;
  organizationId?: string;
  userName?: string;
}

export interface PlayClayEnvelope<T> {
  statusCode: number;
  statusDescription?: string;
  records?: T[];
  total?: number;
}

export class PlayClayApiError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
    readonly httpStatus?: number,
  ) {
    super(message);
    this.name = 'PlayClayApiError';
  }
}
