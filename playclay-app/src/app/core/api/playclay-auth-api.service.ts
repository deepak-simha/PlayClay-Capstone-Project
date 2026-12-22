import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlayClayErrorMapper } from '../errors/playclay-error.mapper';
import { withRequestTimeout } from '../http/request-timeout';
import {
  BffLoginRequest,
  BffLoginResponse,
  BffSessionResponse,
  PlayClayLoginRecord,
} from '../models/login.model';

@Injectable({ providedIn: 'root' })
export class PlayClayAuthApiService {
  private readonly http = inject(HttpClient);

  private get base(): string {
    return environment.bffBaseUrl.replace(/\/$/, '');
  }

  login(userName: string, password: string, isEncrypted = false): Observable<PlayClayLoginRecord> {
    const body: BffLoginRequest = { userName, password, isEncrypted };

    return this.http
      .post<BffLoginResponse>(`${this.base}/v1/auth/login`, body, { withCredentials: true })
      .pipe(
        withRequestTimeout(),
        map((response) => {
          if (response.status !== 'ok' || !response.organizationId) {
            throw new Error(response.message ?? 'Sign-in failed');
          }
          // Guard: SPA must never receive a token (US-14.AC3)
          if ('cognitoToken' in (response as object)) {
            throw new Error('Unexpected token in login response');
          }
          return {
            organizationId: response.organizationId,
            userName: response.userName ?? userName,
          };
        }),
        catchError((err) => throwError(() => PlayClayErrorMapper.fromHttp(err))),
      );
  }

  logout(): Observable<void> {
    return this.http
      .post<{ status: string }>(`${this.base}/v1/auth/logout`, {}, { withCredentials: true })
      .pipe(
        withRequestTimeout(),
        map(() => undefined),
        catchError((err) => throwError(() => PlayClayErrorMapper.fromHttp(err))),
      );
  }

  session(): Observable<BffSessionResponse> {
    return this.http
      .get<BffSessionResponse>(`${this.base}/v1/auth/session`, { withCredentials: true })
      .pipe(
        withRequestTimeout(),
        catchError((err) => throwError(() => PlayClayErrorMapper.fromHttp(err))),
      );
  }
}
