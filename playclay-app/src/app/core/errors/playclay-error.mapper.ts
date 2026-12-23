import { HttpErrorResponse } from '@angular/common/http';
import { PlayClayApiError } from './playclay-api.error';
import { PlayClayEnvelope } from '../models/playclay-envelope';

/**
 * Maps PlayClay envelope / HTTP failures to a user-visible message (Q5 / §5.3).
 * Prefer `statusDescription` when present.
 */
export class PlayClayErrorMapper {
  static fromEnvelope(envelope: PlayClayEnvelope, fallback = 'Request failed'): PlayClayApiError {
    const message =
      (typeof envelope.statusDescription === 'string' &&
        envelope.statusDescription.trim()) ||
      fallback;
    return new PlayClayApiError(message, envelope.statusCode);
  }

  static fromHttp(error: unknown, fallback = 'Unable to reach the service'): PlayClayApiError {
    if (error instanceof PlayClayApiError) {
      return error;
    }
    if (error instanceof Error && error.name === 'TimeoutError') {
      return new PlayClayApiError(fallback);
    }
    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | (PlayClayEnvelope & { message?: string })
        | string
        | null;
      if (body && typeof body === 'object') {
        const desc =
          (typeof body.statusDescription === 'string' && body.statusDescription.trim()) ||
          (typeof body.message === 'string' && body.message.trim()) ||
          '';
        if (desc) {
          return new PlayClayApiError(desc, body.statusCode, error.status);
        }
      }
      if (typeof body === 'string' && body.trim()) {
        return new PlayClayApiError(body.trim(), undefined, error.status);
      }
      if (error.status === 0) {
        return new PlayClayApiError(fallback, undefined, 0);
      }
      return new PlayClayApiError(
        error.statusText?.trim() || fallback,
        undefined,
        error.status,
      );
    }
    if (error instanceof Error && error.message.trim()) {
      return new PlayClayApiError(error.message);
    }
    return new PlayClayApiError(fallback);
  }

  static assertSuccess<T>(envelope: PlayClayEnvelope<T>): PlayClayEnvelope<T> {
    const code =
      typeof envelope.statusCode === 'string'
        ? Number(envelope.statusCode)
        : envelope.statusCode;
    if (code !== 1000) {
      throw PlayClayErrorMapper.fromEnvelope(envelope);
    }
    return envelope;
  }
}
