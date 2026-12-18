import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-section-card',
  standalone: true,
  template: `
    <section class="card" [attr.data-section]="title">
      <header>
        <h2>{{ title }}</h2>
        @if (badge) {
          <span class="badge">{{ badge }}</span>
        }
      </header>
      @if (error) {
        <p class="error" role="alert">{{ error }}</p>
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
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 1rem 1.15rem 1.15rem;
        min-height: 10rem;
      }
      header {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        margin-bottom: 0.85rem;
      }
      h2 {
        margin: 0;
        font-size: 1.05rem;
      }
      .badge {
        margin-left: auto;
        background: #e8eefc;
        color: #1a4db3;
        border-radius: 999px;
        padding: 0.15rem 0.55rem;
        font-size: 0.8rem;
        font-weight: 600;
      }
      .error {
        color: #b00020;
        background: #fdecea;
        padding: 0.65rem 0.75rem;
        border-radius: 6px;
        margin: 0;
      }
      .empty {
        color: #6b7280;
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
