import { Component, Input, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="layout">
      <aside class="sidebar" aria-label="Primary">
        <a
          class="nav-item"
          routerLink="/leads"
          routerLinkActive="active"
          title="Leads"
          aria-label="Leads"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              fill="currentColor"
              d="M4 4h16v2.5L14 14v5l-4 2v-7L4 6.5V4zm2.3 2 5.7 6.4V18l1-.5v-5.6L18.7 6H6.3z"
            />
          </svg>
          <span>Leads</span>
        </a>
      </aside>

      <div class="main-col">
        <header class="topbar">
          <a class="pc-brand" routerLink="/leads" aria-label="PlayClay home">
            <img src="assets/playclay-mark.svg" alt="" width="28" height="28" />
            <span class="wordmark">PlayClay</span>
          </a>
          <div class="end">
            @if (userName) {
              <span class="hello">Hi {{ firstName }}</span>
            }
            <button type="button" class="pc-btn pc-btn-ghost sign-out" (click)="onSignOut()">
              Sign out
            </button>
          </div>
        </header>

        <main class="pc-page content">
          @if (pageTitle) {
            <div class="title-row">
              <h1 class="page-title">{{ pageTitle }}</h1>
              @if (countLabel) {
                <span class="total-pill">(Total: {{ countLabel }})</span>
              }
            </div>
          }
          <ng-content />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .layout {
        display: flex;
        min-height: 100vh;
        background: var(--pc-color-canvas);
      }
      .sidebar {
        width: var(--pc-sidebar-width);
        flex-shrink: 0;
        background: var(--pc-color-navy);
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 1rem 0.5rem;
        gap: 0.5rem;
      }
      .nav-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.25rem;
        width: 100%;
        padding: 0.65rem 0.35rem;
        border-radius: 10px;
        color: rgb(255 255 255 / 75%);
        text-decoration: none;
        font-size: 0.7rem;
        font-weight: 600;
      }
      .nav-item:hover {
        background: rgb(255 255 255 / 8%);
        color: #fff;
      }
      .nav-item.active {
        background: rgb(255 255 255 / 14%);
        color: #fff;
        box-shadow: inset 0 0 0 1px rgb(255 255 255 / 18%);
      }
      .main-col {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .topbar {
        display: flex;
        align-items: center;
        gap: 1rem;
        min-height: var(--pc-shell-height);
        padding: 0 1.5rem;
        background: var(--pc-color-surface);
        border-bottom: 1px solid var(--pc-color-border);
      }
      .end {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .hello {
        font-size: 0.92rem;
        font-weight: 600;
        color: var(--pc-color-ink);
      }
      .sign-out {
        color: var(--pc-color-navy);
        font-weight: 600;
      }
      .content {
        flex: 1;
      }
      .title-row {
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 0.65rem;
        margin-bottom: var(--pc-space-5);
      }
      .page-title {
        margin: 0;
        font-size: 1.65rem;
        font-family: var(--pc-font-display);
        color: var(--pc-color-navy);
        letter-spacing: -0.02em;
      }
      .total-pill {
        display: inline-flex;
        align-items: center;
        padding: 0.2rem 0.65rem;
        border-radius: var(--pc-radius-pill);
        background: var(--pc-color-count-bg);
        color: var(--pc-color-count);
        font-size: 0.82rem;
        font-weight: 700;
      }
      @media (max-width: 720px) {
        .sidebar {
          display: none;
        }
        .topbar {
          padding: 0 1rem;
        }
        .hello {
          max-width: 8rem;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }
    `,
  ],
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  @Input() userName = '';
  @Input() pageTitle = '';
  @Input() countLabel = '';

  get firstName(): string {
    const raw = this.userName.trim();
    if (!raw) {
      return '';
    }
    const local = raw.includes('@') ? raw.split('@')[0]! : raw;
    const part = local.split(/[.\s_]+/)[0] ?? local;
    return part.charAt(0).toUpperCase() + part.slice(1);
  }

  onSignOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/sign-in');
  }
}
