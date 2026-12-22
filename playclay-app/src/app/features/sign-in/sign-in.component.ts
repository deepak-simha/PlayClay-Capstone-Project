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
    <div class="split">
      <section class="brand-pane" aria-label="PlayClay">
        <a class="pc-brand top-brand" href="/" aria-label="PlayClay" (click)="$event.preventDefault()">
          <img src="assets/playclay-mark.svg" alt="" width="32" height="32" />
          <span class="wordmark">PlayClay</span>
        </a>
        <div class="hero">
          <div class="illus" aria-hidden="true">
            <div class="illus-card">
              <span></span><span></span><span></span>
              <div class="play"></div>
            </div>
          </div>
          <h2>Light weight CRM</h2>
          <p>Review a lead, its activity and what to do next in one place.</p>
        </div>
      </section>

      <section class="form-pane">
        <div class="form-wrap">
          <h1>Hello again!</h1>
          <p class="lead"><strong>Sign in</strong></p>
          <p class="hint">Enter your username and password to log in.</p>

          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <label>
              User name
              <input
                class="pc-input"
                type="text"
                formControlName="userName"
                autocomplete="username"
                maxlength="128"
                placeholder="Enter user name"
              />
            </label>
            @if (form.controls.userName.touched && form.controls.userName.hasError('required')) {
              <p class="field-error" role="alert">User name is required</p>
            }
            @if (form.controls.userName.touched && form.controls.userName.hasError('maxlength')) {
              <p class="field-error" role="alert">User name is too long</p>
            }

            <label>
              Password
              <input
                class="pc-input"
                type="password"
                formControlName="password"
                autocomplete="current-password"
                maxlength="128"
                placeholder="Enter password"
              />
            </label>
            @if (form.controls.password.touched && form.controls.password.hasError('required')) {
              <p class="field-error" role="alert">Password is required</p>
            }
            @if (form.controls.password.touched && form.controls.password.hasError('maxlength')) {
              <p class="field-error" role="alert">Password is too long</p>
            }

            @if (errorMessage()) {
              <p class="pc-error" role="alert">{{ errorMessage() }}</p>
            }

            <button
              type="submit"
              class="pc-btn pc-btn-primary submit"
              [disabled]="submitting()"
            >
              {{ submitting() ? 'Signing in…' : 'Sign in' }}
            </button>
          </form>
        </div>
        <p class="footer">PlayClay Lead Analysis</p>
      </section>
    </div>
  `,
  styles: [
    `
      .split {
        min-height: 100vh;
        display: grid;
        grid-template-columns: 1fr 1fr;
      }
      .brand-pane {
        background: var(--pc-color-panel);
        padding: 1.75rem 2rem;
        display: flex;
        flex-direction: column;
      }
      .top-brand {
        align-self: flex-start;
      }
      .hero {
        margin: auto 0;
        max-width: 22rem;
        padding: 2rem 0 4rem;
      }
      .illus {
        margin-bottom: 1.75rem;
      }
      .illus-card {
        position: relative;
        width: 11rem;
        height: 8.5rem;
        border-radius: 14px;
        background: #fff;
        border: 1px solid var(--pc-color-border);
        box-shadow: var(--pc-shadow-md);
        padding: 1.25rem 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.55rem;
        justify-content: center;
      }
      .illus-card span {
        display: block;
        height: 0.55rem;
        border-radius: 4px;
        background: #d8deed;
        width: 70%;
      }
      .illus-card span:nth-child(2) {
        width: 55%;
      }
      .illus-card span:nth-child(3) {
        width: 40%;
      }
      .play {
        position: absolute;
        right: 1rem;
        top: 50%;
        transform: translateY(-50%);
        width: 2.4rem;
        height: 2.4rem;
        border-radius: 50%;
        background: var(--pc-color-accent);
        box-shadow: 0 4px 12px rgb(232 93 4 / 35%);
      }
      .play::after {
        content: '';
        position: absolute;
        left: 0.95rem;
        top: 0.7rem;
        border-style: solid;
        border-width: 0.5rem 0 0.5rem 0.75rem;
        border-color: transparent transparent transparent #fff;
      }
      .hero h2 {
        margin: 0 0 0.5rem;
        font-size: 1.65rem;
        color: var(--pc-color-navy);
        font-family: var(--pc-font-display);
      }
      .hero p {
        margin: 0;
        color: var(--pc-color-ink-muted);
        line-height: 1.5;
      }
      .form-pane {
        background: var(--pc-color-surface);
        display: flex;
        flex-direction: column;
        padding: 2rem;
        position: relative;
      }
      .form-wrap {
        margin: auto;
        width: min(100%, 22rem);
      }
      h1 {
        margin: 0 0 0.35rem;
        font-size: 2rem;
        color: var(--pc-color-navy);
        font-family: var(--pc-font-display);
        letter-spacing: -0.02em;
      }
      .lead {
        margin: 0 0 0.25rem;
        color: var(--pc-color-ink);
        font-size: 1.05rem;
      }
      .hint {
        margin: 0 0 1.75rem;
        color: var(--pc-color-ink-muted);
        font-size: 0.92rem;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        margin-bottom: 1rem;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--pc-color-ink-muted);
      }
      .pc-input {
        width: 100%;
      }
      .field-error {
        margin: -0.55rem 0 0.85rem;
        color: var(--pc-color-danger);
        font-size: 0.82rem;
        font-weight: 500;
      }
      .submit {
        width: 100%;
        margin-top: 0.5rem;
        padding: 0.75rem 1rem;
      }
      .footer {
        position: absolute;
        right: 1.5rem;
        bottom: 1rem;
        margin: 0;
        font-size: 0.78rem;
        color: var(--pc-color-ink-faint);
      }
      @media (max-width: 860px) {
        .split {
          grid-template-columns: 1fr;
        }
        .brand-pane {
          min-height: auto;
          padding-bottom: 0;
        }
        .hero {
          padding: 1.5rem 0 2rem;
        }
        .footer {
          position: static;
          text-align: center;
          margin-top: 2rem;
        }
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
    userName: ['', [Validators.required, Validators.maxLength(128)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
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
