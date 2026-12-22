import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { PlayClayAuthApiService } from '../api/playclay-auth-api.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let api: jasmine.SpyObj<PlayClayAuthApiService>;

  beforeEach(() => {
    api = jasmine.createSpyObj('PlayClayAuthApiService', ['login', 'logout', 'session']);
    TestBed.configureTestingModule({
      providers: [{ provide: PlayClayAuthApiService, useValue: api }],
    });
    service = TestBed.inject(AuthService);
  });

  it('stores profile in memory without a token and not in localStorage', () => {
    localStorage.clear();
    api.login.and.returnValue(
      of({
        organizationId: 'org',
        userName: 'rep',
      }),
    );

    service.login('rep', 'secret').subscribe();

    expect(service.isSignedIn()).toBeTrue();
    expect(service.getOrganizationId()).toBe('org');
    expect(service.getUserName()).toBe('rep');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('logout clears session and calls BFF', () => {
    api.login.and.returnValue(of({ organizationId: 'org', userName: 'rep' }));
    api.logout.and.returnValue(of(undefined));
    service.login('rep', 'secret').subscribe();
    service.logout();
    expect(service.isSignedIn()).toBeFalse();
    expect(api.logout).toHaveBeenCalled();
  });

  it('restoreSession hydrates from BFF cookie session', () => {
    api.session.and.returnValue(
      of({ authenticated: true, organizationId: 'org-1', userName: 'rep.jane' }),
    );
    let ok = false;
    service.restoreSession().subscribe((v) => (ok = v));
    expect(ok).toBeTrue();
    expect(service.getOrganizationId()).toBe('org-1');
  });
});
