import { TimeoutError, catchError, throwError, timeout, type MonoTypeOperatorFunction } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlayClayApiError } from '../errors/playclay-api.error';

/** SPA → BFF request timeout (DEF-004 / Q-D1). */
export const REQUEST_TIMEOUT_MS = environment.requestTimeoutMs ?? 30_000;

export function isTimeoutError(error: unknown): boolean {
  return error instanceof TimeoutError || (error instanceof Error && error.name === 'TimeoutError');
}

/** Fail the call if the BFF does not answer in time (R2.AC2, R7.AC2, R8.AC3, R14.AC2). */
export function withRequestTimeout<T>(
  ms: number = REQUEST_TIMEOUT_MS,
): MonoTypeOperatorFunction<T> {
  return (source) =>
    source.pipe(
      timeout({ first: ms }),
      catchError((err: unknown) => {
        if (isTimeoutError(err)) {
          return throwError(() => new PlayClayApiError('Unable to reach the service'));
        }
        return throwError(() => err);
      }),
    );
}
