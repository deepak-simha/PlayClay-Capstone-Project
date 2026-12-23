import { config } from '../config.js';
import { PlayClayApiError, PlayClayEnvelope } from './types.js';

export interface ProxyQuery {
  [key: string]: string | undefined;
}

/**
 * GET PlayClay resource with the session cognitoToken as `authorization`.
 */
export async function proxyPlayClayGet<T>(
  baseUrl: string,
  query: ProxyQuery,
  cognitoToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PlayClayEnvelope<T>> {
  if (!baseUrl) {
    throw new PlayClayApiError('PlayClay URL is not configured', undefined, 500);
  }

  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, value);
    }
  }

  let response: Response;
  try {
    response = await fetchImpl(url.toString(), {
      method: 'GET',
      headers: {
        authorization: cognitoToken,
        accept: 'application/json',
      },
      signal: AbortSignal.timeout(config.playclay.timeoutMs),
    });
  } catch {
    throw new PlayClayApiError('PlayClay API is unreachable', undefined, 503);
  }

  let payload: PlayClayEnvelope<T>;
  try {
    payload = (await response.json()) as PlayClayEnvelope<T>;
  } catch {
    throw new PlayClayApiError(
      'PlayClay API returned an invalid response',
      undefined,
      502,
    );
  }

  if (!response.ok) {
    throw new PlayClayApiError(
      payload.statusDescription ?? `PlayClay request failed (HTTP ${response.status})`,
      payload.statusCode,
      response.status === 401 || response.status === 403 ? response.status : 502,
    );
  }

  return payload;
}

export function leadsBaseUrl(): string {
  return config.playclay.leadsUrl;
}

export function activityBaseUrl(): string {
  return config.playclay.activityUrl;
}
