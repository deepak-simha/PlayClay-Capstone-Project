import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { PlayClayAuthApiService } from '../api/playclay-auth-api.service';
import { PlayClayLoginRecord } from '../models/login.model';

export interface AuthSession {
  organizationId: string;
  userName: string;
}

/**
 * Browser-side session profile only (ADR-13 / NFR3 / P13).
 * PlayClay cognitoToken lives in the BFF HttpOnly cookie — never in SPA memory or storage.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly authApi = inject(PlayClayAuthApiService);

  private readonly sessionSignal = signal<AuthSession | null>(null);

  readonly session = this.sessionSignal.asReadonly();

  isSignedIn(): boolean {
    return this.sessionSignal() !== null;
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
          organizationId: String(record.organizationId),
          userName: String(record.userName ?? userName),
        });
      }),
    );
  }

  /**
   * Hydrate in-memory profile from the BFF cookie session (page refresh).
   */
  restoreSession(): Observable<boolean> {
    if (this.sessionSignal()) {
      return of(true);
    }
    return this.authApi.session().pipe(
      tap((s) => {
        if (s.authenticated && s.organizationId) {
          this.sessionSignal.set({
            organizationId: s.organizationId,
            userName: s.userName ?? '',
          });
        }
      }),
      map((s) => Boolean(s.authenticated && s.organizationId)),
      catchError(() => of(false)),
    );
  }

  /** Clears local profile and asks BFF to destroy the HttpOnly session. */
  logout(): void {
    this.sessionSignal.set(null);
    this.authApi.logout().subscribe({ error: () => undefined });
  }
}
