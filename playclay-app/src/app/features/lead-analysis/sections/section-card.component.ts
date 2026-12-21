import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-section-card',
  standalone: true,
  template: `
    <section class="card pc-surface" [attr.data-section]="title">
      <header>
        <h2>{{ title }}</h2>
        @if (badge) {
          <span class="pc-badge">{{ badge }}</span>
        }
      </header>
      @if (error) {
        <p class="pc-error" role="alert">{{ error }}</p>
      } @else if (emptyMessage) {
        <p class="empty">{{ emptyMessage }}</p>
      } @else {
        <div class="body">
          <ng-content />
        </div>
      }
    </section>
  `,
  styles: [
    `
      .card {
        padding: 0.85rem 1rem 1rem;
        min-height: 0;
      }
      header {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        margin-bottom: 0.55rem;
      }
      h2 {
        margin: 0;
        font-size: 1.05rem;
        font-family: var(--pc-font-display);
        color: var(--pc-color-navy);
      }
      .pc-badge {
        margin-left: auto;
      }
      .empty {
        color: var(--pc-color-ink-muted);
        margin: 0;
      }
    `,
  ],
})
export class SectionCardComponent {
  @Input({ required: true }) title!: string;
  @Input() badge = '';
  @Input() error: string | null = null;
  @Input() emptyMessage: string | null = null;
}
