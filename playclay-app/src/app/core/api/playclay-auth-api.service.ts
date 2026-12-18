import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlayClayErrorMapper } from '../errors/playclay-error.mapper';
import {
  PlayClayLoginRecord,
  PlayClayLoginRequest,
  PlayClayLoginResponse,
} from '../models/login.model';

@Injectable({ providedIn: 'root' })
export class PlayClayAuthApiService {
  private readonly http = inject(HttpClient);

  login(userName: string, password: string, isEncrypted = false): Observable<PlayClayLoginRecord> {
    const body: PlayClayLoginRequest = {
      userName,
      password: isEncrypted ? btoa(password) : password,
      isEncrypted,
      appName: 'PlayClay',
      channel: 'Web',
    };

    return this.http.post<PlayClayLoginResponse>(environment.playclayLoginUrl, body).pipe(
      map((response) => {
        PlayClayErrorMapper.assertSuccess(response);
        // Login API returns cognitoToken / organizationId at the root (not records[0]).
        const cognitoToken = response.cognitoToken;
        const organizationId = response.organizationId;
        if (!cognitoToken || !organizationId) {
          throw new Error('Login succeeded but token or organizationId is missing');
        }
        return {
          cognitoToken,
          organizationId,
          userName: response.userName ?? userName,
        };
      }),
      catchError((err) => throwError(() => PlayClayErrorMapper.fromHttp(err))),
    );
  }
}
