import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

function isPlayClayUrl(url: string): boolean {
  return (
    url.startsWith(environment.playclayLeadsUrl) ||
    url.startsWith(environment.playclayActivityUrl) ||
    url.startsWith(environment.playclayLoginUrl)
  );
}

/**
 * Attaches in-memory PlayClay token to Leads/Activity calls.
 * On HTTP 401 from PlayClay (except login), clears session and routes to sign-in (T5 / R3).
 */
export const playclayAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.getToken();

  let outgoing = req;
  const isLogin = req.url.startsWith(environment.playclayLoginUrl);

  if (token && isPlayClayUrl(req.url) && !isLogin && !req.headers.has('authorization')) {
    outgoing = req.clone({ setHeaders: { authorization: token } });
  }

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        isPlayClayUrl(req.url) &&
        !isLogin
      ) {
        auth.logout();
        void router.navigateByUrl('/sign-in');
      }
      return throwError(() => err);
    }),
  );
};
