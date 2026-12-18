import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { PlayClayAuthApiService } from '../api/playclay-auth-api.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let api: jasmine.SpyObj<PlayClayAuthApiService>;

  beforeEach(() => {
    api = jasmine.createSpyObj('PlayClayAuthApiService', ['login']);
    TestBed.configureTestingModule({
      providers: [{ provide: PlayClayAuthApiService, useValue: api }],
    });
    service = TestBed.inject(AuthService);
  });

  it('stores session in memory and not localStorage', () => {
    localStorage.clear();
    api.login.and.returnValue(
      of({
        cognitoToken: 'tok',
        organizationId: 'org',
        userName: 'rep',
      }),
    );

    service.login('rep', 'secret').subscribe();

    expect(service.isSignedIn()).toBeTrue();
    expect(service.getToken()).toBe('tok');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('logout clears session', () => {
    api.login.and.returnValue(
      of({ cognitoToken: 'tok', organizationId: 'org', userName: 'rep' }),
    );
    service.login('rep', 'secret').subscribe();
    service.logout();
    expect(service.isSignedIn()).toBeFalse();
    expect(service.getToken()).toBeNull();
  });
});
