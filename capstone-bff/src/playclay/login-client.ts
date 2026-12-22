import { config } from '../config.js';
import {
  PlayClayApiError,
  PlayClayLoginRequest,
  PlayClayLoginSuccess,
} from './types.js';

export interface LoginResult {
  cognitoToken: string;
  organizationId: string;
  userName: string;
}

/**
 * Calls PlayClay Login from the server. Never expose cognitoToken to the SPA.
 */
export async function loginToPlayClay(
  userName: string,
  password: string,
  isEncrypted = false,
  fetchImpl: typeof fetch = fetch,
): Promise<LoginResult> {
  const url = config.playclay.loginUrl;
  if (!url) {
    throw new PlayClayApiError('PLAYCLAY_LOGIN_URL is not configured', undefined, 500);
  }

  const body: PlayClayLoginRequest = {
    userName,
    password: isEncrypted
      ? Buffer.from(password, 'utf8').toString('base64')
      : password,
    isEncrypted,
    appName: 'PlayClay',
    channel: 'Web',
  };

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.playclay.timeoutMs),
    });
  } catch {
    throw new PlayClayApiError(
      'Authentication Service is unreachable',
      undefined,
      503,
    );
  }

  let payload: PlayClayLoginSuccess;
  try {
    payload = (await response.json()) as PlayClayLoginSuccess;
  } catch {
    throw new PlayClayApiError(
      'Authentication Service returned an invalid response',
      undefined,
      502,
    );
  }

  if (!response.ok) {
    throw new PlayClayApiError(
      payload.statusDescription ?? `Login failed (HTTP ${response.status})`,
      payload.statusCode,
      response.status,
    );
  }

  if (payload.statusCode !== 1000) {
    throw new PlayClayApiError(
      payload.statusDescription ?? 'Sign-in failed',
      payload.statusCode,
      401,
    );
  }

  if (!payload.cognitoToken || !payload.organizationId) {
    throw new PlayClayApiError(
      'Login succeeded but token or organizationId is missing',
      payload.statusCode,
      502,
    );
  }

  return {
    cognitoToken: payload.cognitoToken,
    organizationId: payload.organizationId,
    userName: payload.userName ?? userName,
  };
}
