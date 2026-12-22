import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SignInComponent } from './sign-in.component';

describe('SignInComponent', () => {
  let fixture: ComponentFixture<SignInComponent>;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj('AuthService', ['isSignedIn', 'login']);
    auth.isSignedIn.and.returnValue(false);

    await TestBed.configureTestingModule({
      imports: [SignInComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    }).compileComponents();

    fixture = TestBed.createComponent(SignInComponent);
    fixture.detectChanges();
  });

  it('shows required messages when Sign in is submitted empty (DEF-001 / R1.AC2)', () => {
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBeFalse();

    button.click();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('User name is required');
    expect(text).toContain('Password is required');
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('rejects a user name or password longer than 128 characters (NFR11)', () => {
    const tooLong = 'a'.repeat(129);
    fixture.componentInstance.form.setValue({ userName: tooLong, password: 'pw' });
    fixture.componentInstance.form.markAllAsTouched();
    fixture.detectChanges();

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('User name is too long');
    expect(auth.login).not.toHaveBeenCalled();
  });
});
