import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PlayClayApiError } from '../../core/errors/playclay-api.error';

@Component({
  selector: 'app-sign-in',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="sign-in">
      <h1>PlayClay</h1>
      <p class="sub">Sign in with your PlayClay account</p>

      <form [formGroup]="form" (ngSubmit)="onSubmit()">
        <label>
          User name
          <input type="text" formControlName="userName" autocomplete="username" />
        </label>
        @if (form.controls.userName.touched && form.controls.userName.invalid) {
          <p class="field-error" role="alert">User name is required</p>
        }

        <label>
          Password
          <input type="password" formControlName="password" autocomplete="current-password" />
        </label>
        @if (form.controls.password.touched && form.controls.password.invalid) {
          <p class="field-error" role="alert">Password is required</p>
        }

        @if (errorMessage()) {
          <p class="api-error" role="alert">{{ errorMessage() }}</p>
        }

        <button type="submit" [disabled]="submitting() || form.invalid">Sign in</button>
      </form>
    </section>
  `,
  styles: [
    `
      .sign-in {
        max-width: 22rem;
        margin: 4rem auto;
        padding: 2rem;
        background: #fff;
        border-radius: 8px;
        box-shadow: 0 1px 4px rgb(0 0 0 / 8%);
        font-family: system-ui, sans-serif;
      }
      h1 {
        margin: 0 0 0.25rem;
        font-size: 1.75rem;
      }
      .sub {
        margin: 0 0 1.5rem;
        color: #555;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        margin-bottom: 1rem;
        font-size: 0.9rem;
      }
      input {
        padding: 0.5rem 0.65rem;
        border: 1px solid #ccc;
        border-radius: 4px;
        font-size: 1rem;
      }
      button {
        width: 100%;
        padding: 0.65rem;
        border: none;
        border-radius: 4px;
        background: #0b5fff;
        color: #fff;
        font-size: 1rem;
        cursor: pointer;
      }
      button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .field-error,
      .api-error {
        color: #b00020;
        font-size: 0.85rem;
        margin: -0.5rem 0 1rem;
      }
    `,
  ],
})
export class SignInComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    userName: ['', Validators.required],
    password: ['', Validators.required],
  });

  constructor() {
    if (this.auth.isSignedIn()) {
      void this.router.navigateByUrl('/leads');
    }
  }

  onSubmit(): void {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { userName, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.login(userName, password).subscribe({
      next: () => {
        this.submitting.set(false);
        void this.router.navigateByUrl('/leads');
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const message =
          err instanceof PlayClayApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Sign-in failed';
        this.errorMessage.set(message);
      },
    });
  }
}
