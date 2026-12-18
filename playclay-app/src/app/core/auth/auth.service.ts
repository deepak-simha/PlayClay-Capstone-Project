import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { PlayClayAuthApiService } from '../api/playclay-auth-api.service';
import { PlayClayLoginRecord } from '../models/login.model';

export interface AuthSession {
  cognitoToken: string;
  organizationId: string;
  userName: string;
}

/**
 * In-memory PlayClay session only (ADR-10 / NFR3 / P13).
 * Never write cognitoToken to localStorage / sessionStorage / IndexedDB.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly authApi = inject(PlayClayAuthApiService);

  private readonly sessionSignal = signal<AuthSession | null>(null);

  readonly session = this.sessionSignal.asReadonly();

  isSignedIn(): boolean {
    return this.sessionSignal() !== null;
  }

  getToken(): string | null {
    return this.sessionSignal()?.cognitoToken ?? null;
  }

  getOrganizationId(): string | null {
    return this.sessionSignal()?.organizationId ?? null;
  }

  getUserName(): string | null {
    return this.sessionSignal()?.userName ?? null;
  }

  login(userName: string, password: string): Observable<PlayClayLoginRecord> {
    return this.authApi.login(userName, password).pipe(
      tap((record) => {
        this.sessionSignal.set({
          cognitoToken: String(record.cognitoToken),
          organizationId: String(record.organizationId),
          userName: String(record.userName ?? userName),
        });
      }),
    );
  }

  logout(): void {
    this.sessionSignal.set(null);
  }
}
