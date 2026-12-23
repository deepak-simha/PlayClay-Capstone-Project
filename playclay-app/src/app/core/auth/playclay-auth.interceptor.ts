import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

function isBffUrl(url: string): boolean {
  const base = environment.bffBaseUrl.replace(/\/$/, '');
  return Boolean(base) && url.startsWith(base);
}

/**
 * Sends cookies on Capstone BFF calls. On HTTP 401 (except login), clears
 * local session and routes to sign-in (T5 / R3 / ADR-13).
 */
export const playclayAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  let outgoing = req;
  if (isBffUrl(req.url) && !req.withCredentials) {
    outgoing = req.clone({ withCredentials: true });
  }

  const isLogin = req.url.includes('/v1/auth/login');

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        isBffUrl(req.url) &&
        !isLogin
      ) {
        auth.logout();
        void router.navigateByUrl('/sign-in');
      }
      return throwError(() => err);
    }),
  );
};
