import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LeadDetailFacade } from '../../core/api/lead-detail.facade';
import { AuthService } from '../../core/auth/auth.service';
import { PlayClayApiError } from '../../core/errors/playclay-api.error';
import {
  activitySummaryLine,
  buildTimeline,
  lastActivity,
  nextUpActivity,
  openActivitiesCount,
  relativeActivityLabel,
} from '../../core/models/activity.helpers';
import { PlayClayActivity } from '../../core/models/activity.model';
import {
  PlayClayLead,
  displayOrBlank,
  formatLeadCreatedDate,
  leadDisplayName,
  leadEnquirySource,
  leadOwnerDisplay,
} from '../../core/models/lead.model';
import { parseUtcInstant, utcCalendarDaysAgo } from '../../core/models/utc-calendar';
import { AppShellComponent } from '../../shared/app-shell.component';

const STATUS_PATH = ['New', 'Open', 'Working', 'Converted', 'Not Converted'] as const;

/** About field order aligned with QA PlayClay Lead Details. */
type AboutFieldDef = {
  label: string;
  keys: string[];
  format?: 'date';
};

const ABOUT_FIELDS: AboutFieldDef[] = [
  { label: 'Company', keys: ['company'] },
  { label: 'Title', keys: ['title', 'designation'] },
  { label: 'Gender', keys: ['gender'] },
  { label: 'Product', keys: ['product', 'product_name'] },
  { label: 'Rating', keys: ['rating'] },
  { label: 'Source', keys: ['enquiry_source', 'lead_source'] },
  { label: 'Email', keys: ['email'] },
  { label: 'Second email', keys: ['second_email', 'email2'] },
  { label: 'Phone', keys: ['phone'] },
  { label: 'Mobile', keys: ['mobile_phone', 'mobile'] },
  { label: 'Second phone', keys: ['second_phone', 'phone2'] },
  { label: 'Website', keys: ['website_url', 'website'] },
  { label: 'Referred by', keys: ['referred_by'] },
  { label: 'Expected delivery', keys: ['expected_delivery'] },
  { label: 'Address', keys: ['address'] },
  { label: 'Description', keys: ['lead_description', 'description'] },
  { label: 'Created', keys: ['created_date'], format: 'date' },
];

@Component({
  selector: 'app-lead-detail',
  standalone: true,
  imports: [RouterLink, AppShellComponent],
  template: `
    <app-shell [userName]="userName">
      @if (loading()) {
        <p class="pc-status">Loading lead…</p>
      } @else if (errorMessage()) {
        <p class="pc-error" role="alert">{{ errorMessage() }}</p>
        <a routerLink="/leads">Back to leads</a>
      } @else if (lead()) {
        <nav class="pc-crumbs" aria-label="Breadcrumb">
          <a routerLink="/leads">Leads</a>
          <span aria-hidden="true">›</span>
          <span>{{ nameOf(lead()!) }}</span>
        </nav>

        <div class="header-card pc-surface">
          <div class="avatar" aria-hidden="true">{{ initials(lead()!) }}</div>
          <div class="header-main">
            <div class="name-row">
              <h1>{{ nameOf(lead()!) }}</h1>
              @if (blank(lead()!.lead_status)) {
                <span class="pc-badge" [attr.data-status]="blank(lead()!.lead_status)">{{
                  blank(lead()!.lead_status)
                }}</span>
              }
              @if (blank(lead()!.company)) {
                <span class="company">{{ blank(lead()!.company) }}</span>
              }
            </div>
          </div>
          <div class="actions">
            <span class="owner-label"
              >Lead Owner: {{ ownerOf(lead()!) || 'No owner' }}</span
            >
            <a class="pc-btn pc-btn-primary primary" [routerLink]="['/leads', leadId, 'analysis']"
              >Analyse lead</a
            >
          </div>
        </div>

        <ol class="status-path" aria-label="Lead status path">
          @for (stage of statusPath; track stage) {
            <li
              [class.current]="isCurrentStage(lead()!, stage)"
              [class.reached]="isReached(lead()!, stage)"
            >
              {{ stage }}
            </li>
          }
        </ol>

        <div class="tiles">
          <article class="pc-surface">
            <h2>Status</h2>
            <p class="tile-value">{{ blank(lead()!.lead_status) || '—' }}</p>
          </article>
          <article class="pc-surface">
            <h2>Days as Lead</h2>
            <p class="tile-value">{{ daysAsLead(lead()!) }}</p>
          </article>
          <article class="pc-surface">
            <h2>Expected Revenue</h2>
            <p class="tile-value">{{ revenueDisplay(lead()!) }}</p>
          </article>
          <article class="pc-surface">
            <h2>Open Activities</h2>
            <p class="tile-value">{{ openCount() }}</p>
          </article>
          <article class="pc-surface">
            <h2>Last Activity</h2>
            <p class="tile-value small">{{ lastActivityLabel() }}</p>
          </article>
        </div>

        <div class="columns">
          <aside class="about pc-surface">
            <h2>About</h2>
            <dl>
              @for (field of visibleAboutFields(lead()!); track field.label) {
                <div>
                  <dt>{{ field.label }}</dt>
                  <dd [class.unset]="!field.set">{{ field.display }}</dd>
                </div>
              }
            </dl>
            @if (emptyAboutCount(lead()!) > 0) {
              <button type="button" class="pc-link-accent" (click)="showEmpty.set(!showEmpty())">
                {{
                  showEmpty()
                    ? 'Hide empty fields'
                    : 'Show ' + emptyAboutCount(lead()!) + ' more fields'
                }}
              </button>
            }
          </aside>

          <section class="timeline pc-surface">
            <div class="tabs">
              <span class="tab active">Timeline</span>
              <span class="tab">Activities ({{ activities().length }})</span>
            </div>

            @if (activityError()) {
              <p class="pc-error strip" role="alert">{{ activityError() }}</p>
            } @else {
              @if (activities().length === 0) {
                <p class="pc-status">No activity yet</p>
              }
              @for (group of timelineGroups(); track group.month) {
                <h3 class="month">{{ group.month }}</h3>
                <ul class="entries">
                  @for (entry of group.entries; track entry.key) {
                    <li [class.created]="entry.kind === 'lead-created'">
                      <span class="entry-date">{{ entry.dateLabel }}</span>
                      <div>
                        <strong>{{ entry.title }}</strong>
                        @if (entry.subtitle) {
                          <p>{{ entry.subtitle }}</p>
                        }
                      </div>
                    </li>
                  }
                </ul>
              }
            }
          </section>

          <aside class="next-up pc-surface">
            <h2>Next up</h2>
            @if (nextUp()) {
              <article class="next-card">
                <p class="next-date">{{ relativeActivityLabel(nextUp()!) }}</p>
                <p>{{ activitySummaryLine(nextUp()!) }}</p>
              </article>
            } @else {
              <p class="pc-status">Nothing scheduled.</p>
            }
          </aside>
        </div>
      }
    </app-shell>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      :host ::ng-deep .pc-page {
        padding-top: 1rem;
        padding-bottom: 1.25rem;
      }
      :host ::ng-deep .pc-crumbs {
        margin-bottom: 0.65rem;
      }
      .header-card {
        display: flex;
        gap: 0.85rem;
        align-items: center;
        flex-wrap: wrap;
        padding: 0.85rem 1.1rem;
        margin-bottom: 0.75rem;
      }
      .avatar {
        width: 3.25rem;
        height: 3.25rem;
        border-radius: 10px;
        background: var(--pc-color-navy);
        color: #fff;
        display: grid;
        place-items: center;
        font-weight: 700;
        font-size: 1.1rem;
      }
      .header-main {
        flex: 1 1 12rem;
      }
      .name-row {
        display: flex;
        gap: 0.65rem;
        align-items: center;
        flex-wrap: wrap;
      }
      h1 {
        margin: 0;
        font-size: 1.55rem;
        font-family: var(--pc-font-display);
        color: var(--pc-color-navy);
        letter-spacing: -0.02em;
      }
      .company {
        color: var(--pc-color-ink-muted);
        font-size: 0.95rem;
      }
      .actions {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .owner-label {
        font-size: 0.88rem;
        color: var(--pc-color-ink-muted);
      }
      .status-path {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        list-style: none;
        margin: 0 0 0.75rem;
        padding: 0;
      }
      .status-path li {
        padding: 0.3rem 0.7rem;
        border-radius: var(--pc-radius-pill);
        border: 1px solid var(--pc-color-border);
        color: var(--pc-color-ink-muted);
        font-size: 0.78rem;
        font-weight: 600;
      }
      .status-path li.reached {
        border-color: var(--pc-color-border-strong);
        color: var(--pc-color-ink);
      }
      .status-path li.current {
        background: var(--pc-color-navy);
        border-color: var(--pc-color-navy);
        color: #fff;
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
        gap: 0.55rem;
        margin-bottom: 0.75rem;
      }
      .tiles article {
        padding: 0.7rem 0.85rem;
      }
      .tiles h2 {
        margin: 0;
        font-size: 0.68rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--pc-color-ink-muted);
      }
      .tile-value {
        margin: 0.3rem 0 0;
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--pc-color-navy);
      }
      .tile-value.small {
        font-size: 0.98rem;
      }
      .columns {
        display: grid;
        grid-template-columns: minmax(12rem, 0.9fr) minmax(18rem, 1.6fr) minmax(12rem, 0.9fr);
        gap: 0.65rem;
        align-items: start;
      }
      @media (max-width: 900px) {
        .columns {
          grid-template-columns: 1fr;
        }
      }
      .about,
      .timeline,
      .next-up {
        padding: 0.85rem 1rem;
      }
      .about h2,
      .timeline .tabs,
      .next-up h2 {
        margin: 0 0 0.55rem;
      }
      .about h2,
      .next-up h2 {
        font-size: 0.95rem;
        letter-spacing: 0;
        text-transform: none;
        color: var(--pc-color-navy);
        font-family: var(--pc-font-display);
      }
      dl {
        margin: 0;
      }
      dl div {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.4rem 0;
        border-bottom: 1px solid var(--pc-color-border);
      }
      dl div:last-of-type {
        border-bottom: none;
      }
      dt {
        font-size: 0.88rem;
        color: var(--pc-color-ink-muted);
      }
      dd {
        margin: 0;
        font-weight: 600;
        text-align: right;
        color: var(--pc-color-ink);
      }
      dd.unset {
        font-weight: 400;
        color: var(--pc-color-ink-faint);
      }
      .pc-link-accent {
        margin-top: 0.75rem;
        display: inline-block;
      }
      .tabs {
        display: flex;
        gap: 1rem;
        border-bottom: 1px solid var(--pc-color-border);
      }
      .tab {
        padding: 0.35rem 0 0.65rem;
        color: var(--pc-color-ink-muted);
        font-weight: 600;
      }
      .tab.active {
        color: var(--pc-color-navy);
        border-bottom: 2px solid var(--pc-color-navy);
      }
      .month {
        margin: 1rem 0 0.5rem;
        font-size: 0.75rem;
        letter-spacing: 0.04em;
        color: var(--pc-color-ink-muted);
      }
      .entries {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .entries li {
        display: grid;
        grid-template-columns: 6.5rem 1fr;
        gap: 0.65rem;
        padding: 0.45rem 0;
        border-bottom: 1px solid #f1f5f9;
      }
      .entry-date {
        color: var(--pc-color-ink-muted);
        font-size: 0.85rem;
      }
      .entries p {
        margin: 0.2rem 0 0;
        color: var(--pc-color-ink-muted);
      }
      .next-card {
        border: 1px solid var(--pc-color-border);
        border-radius: var(--pc-radius-sm);
        padding: 0.75rem;
        background: #f8fafc;
      }
      .next-date {
        margin: 0 0 0.35rem;
        font-weight: 700;
      }
      .strip {
        margin-bottom: 0.75rem;
      }
    `,
  ],
})
export class LeadDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly facade = inject(LeadDetailFacade);

  readonly statusPath = STATUS_PATH;
  readonly userName = this.auth.getUserName() ?? '';
  readonly leadId = this.route.snapshot.paramMap.get('id') ?? '';

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly lead = signal<PlayClayLead | null>(null);
  readonly activities = signal<PlayClayActivity[]>([]);
  readonly activityError = signal<string | null>(null);
  /** Empties shown as "— not set"; toggle collapses for a denser About (R8). */
  readonly showEmpty = signal(true);

  readonly openCount = computed(() => openActivitiesCount(this.activities()));
  readonly timeline = computed(() =>
    buildTimeline(this.activities(), this.lead()?.created_date),
  );
  readonly timelineGroups = computed(() => {
    const groups: Array<{ month: string; entries: ReturnType<typeof buildTimeline> }> = [];
    for (const entry of this.timeline()) {
      const last = groups[groups.length - 1];
      if (!last || last.month !== entry.monthLabel) {
        groups.push({ month: entry.monthLabel, entries: [entry] });
      } else {
        last.entries.push(entry);
      }
    }
    return groups;
  });
  readonly nextUp = computed(() => nextUpActivity(this.activities()));

  nameOf = leadDisplayName;
  ownerOf = leadOwnerDisplay;
  blank = displayOrBlank;
  createdOf = (lead: PlayClayLead) => formatLeadCreatedDate(lead.created_date);
  relativeActivityLabel = relativeActivityLabel;
  activitySummaryLine = activitySummaryLine;

  ngOnInit(): void {
    if (!this.leadId) {
      this.loading.set(false);
      this.errorMessage.set('Lead could not be loaded');
      return;
    }
    this.facade.load(this.leadId).subscribe({
      next: (result) => {
        this.lead.set(result.lead);
        this.activities.set(result.activities);
        this.activityError.set(result.activityError);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.lead.set(null);
        this.errorMessage.set(
          err instanceof PlayClayApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Lead could not be loaded',
        );
      },
    });
  }

  initials(lead: PlayClayLead): string {
    const name = leadDisplayName(lead);
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || '?';
  }

  isCurrentStage(lead: PlayClayLead, stage: string): boolean {
    return this.normalizeStatus(lead.lead_status) === stage;
  }

  isReached(lead: PlayClayLead, stage: string): boolean {
    const current = this.normalizeStatus(lead.lead_status);
    const currentIndex = STATUS_PATH.indexOf(current as (typeof STATUS_PATH)[number]);
    const stageIndex = STATUS_PATH.indexOf(stage as (typeof STATUS_PATH)[number]);
    if (currentIndex < 0 || stageIndex < 0) {
      return false;
    }
    return stageIndex <= currentIndex;
  }

  sourceSubtitle(lead: PlayClayLead): string {
    const source = leadEnquirySource(lead);
    return source ? source : 'No source set';
  }

  daysAsLead(lead: PlayClayLead): string {
    const created = parseUtcInstant(lead.created_date);
    if (created === null) {
      return '—';
    }
    return String(utcCalendarDaysAgo(created));
  }

  revenueDisplay(lead: PlayClayLead): string {
    const value = lead.expected_revenue;
    if (value === null || value === undefined || value === '') {
      return '—';
    }
    const num = typeof value === 'number' ? value : Number(value);
    if (Number.isNaN(num)) {
      return String(value);
    }
    return num.toLocaleString();
  }

  revenueSub(lead: PlayClayLead): string {
    const value = lead.expected_revenue;
    if (value === null || value === undefined || value === '') {
      return 'Not set';
    }
    return '';
  }

  aboutRows(lead: PlayClayLead): Array<{ label: string; display: string; set: boolean }> {
    return ABOUT_FIELDS.map((field) => {
      const raw = this.readAboutValue(lead, field.keys);
      if (field.format === 'date') {
        const formatted = formatLeadCreatedDate(raw);
        return {
          label: field.label,
          display: formatted || '— not set',
          set: !!formatted,
        };
      }
      const value = displayOrBlank(raw);
      return {
        label: field.label,
        display: value || '— not set',
        set: !!value,
      };
    });
  }

  visibleAboutFields(lead: PlayClayLead): Array<{ label: string; display: string; set: boolean }> {
    const rows = this.aboutRows(lead);
    return this.showEmpty() ? rows : rows.filter((row) => row.set);
  }

  emptyAboutCount(lead: PlayClayLead): number {
    return this.aboutRows(lead).filter((row) => !row.set).length;
  }

  private readAboutValue(lead: PlayClayLead, keys: string[]): unknown {
    for (const key of keys) {
      const value = lead[key];
      if (displayOrBlank(value)) {
        return value;
      }
    }
    return '';
  }

  lastActivityLabel(): string {
    const activity = lastActivity(this.activities());
    return activity ? relativeActivityLabel(activity) : '—';
  }

  lastActivityType(): string {
    const activity = lastActivity(this.activities());
    return activity ? displayOrBlank(activity.activity_type) || '—' : 'No activity yet';
  }

  private normalizeStatus(status: unknown): string {
    const raw = String(status ?? '').trim();
    if (!raw) {
      return '';
    }
    const match = STATUS_PATH.find((s) => s.toLowerCase() === raw.toLowerCase());
    return match ?? raw;
  }
}
