import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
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
  imports: [RouterLink],
  template: `
    <header class="shell">
      <strong>PlayClay</strong>
      <span class="user">{{ userName }}</span>
      <button type="button" (click)="signOut()">Sign out</button>
    </header>

    <section class="page">
      @if (loading()) {
        <p class="status">Loading lead…</p>
      } @else if (errorMessage()) {
        <p class="error" role="alert">{{ errorMessage() }}</p>
        <a routerLink="/leads">Back to leads</a>
      } @else if (lead()) {
        <nav class="crumbs" aria-label="Breadcrumb">
          <a routerLink="/leads">Leads</a>
          <span aria-hidden="true">›</span>
          <span>{{ nameOf(lead()!) }}</span>
        </nav>

        <div class="header-card">
          <div class="avatar" aria-hidden="true">{{ initials(lead()!) }}</div>
          <div class="header-main">
            <div class="name-row">
              <h1>{{ nameOf(lead()!) }}</h1>
              @if (blank(lead()!.lead_status)) {
                <span class="badge" [attr.data-status]="blank(lead()!.lead_status)">{{
                  blank(lead()!.lead_status)
                }}</span>
              }
            </div>
            <p class="meta">
              @if (blank(lead()!.company)) {
                <span>{{ blank(lead()!.company) }}</span>
              }
              @if (ownerOf(lead()!)) {
                <span>Owner {{ ownerOf(lead()!) }}</span>
              }
            </p>
          </div>
          <div class="actions">
            <a class="primary" [routerLink]="['/leads', leadId, 'analysis']">Analyse lead</a>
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
          <article>
            <h2>Status</h2>
            <p class="tile-value">{{ blank(lead()!.lead_status) || '—' }}</p>
            <p class="tile-sub">{{ sourceSubtitle(lead()!) }}</p>
          </article>
          <article>
            <h2>Days as lead</h2>
            <p class="tile-value">{{ daysAsLead(lead()!) }}</p>
            <p class="tile-sub">since {{ createdOf(lead()!) || '—' }}</p>
          </article>
          <article>
            <h2>Expected revenue</h2>
            <p class="tile-value">{{ revenueDisplay(lead()!) }}</p>
            <p class="tile-sub">{{ revenueSub(lead()!) }}</p>
          </article>
          <article>
            <h2>Open activities</h2>
            <p class="tile-value">{{ openCount() }}</p>
            <p class="tile-sub">still to do</p>
          </article>
          <article>
            <h2>Last activity</h2>
            <p class="tile-value">{{ lastActivityLabel() }}</p>
            <p class="tile-sub">{{ lastActivityType() }}</p>
          </article>
        </div>

        <div class="columns">
          <aside class="about">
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
              <button type="button" class="linkish" (click)="showEmpty.set(!showEmpty())">
                {{ showEmpty() ? 'Hide empty fields' : 'Show empty fields' }}
              </button>
            }
          </aside>

          <section class="timeline">
            <div class="tabs">
              <span class="tab active">Timeline</span>
              <span class="tab">Activities ({{ activities().length }})</span>
            </div>

            @if (activityError()) {
              <p class="error strip" role="alert">{{ activityError() }}</p>
            } @else if (timeline().length === 0) {
              <p class="status">No activity yet</p>
            } @else {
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

          <aside class="next-up">
            <h2>Next up</h2>
            @if (nextUp()) {
              <article class="next-card">
                <p class="next-date">{{ relativeActivityLabel(nextUp()!) }}</p>
                <p>{{ activitySummaryLine(nextUp()!) }}</p>
              </article>
            } @else {
              <p class="status">Nothing scheduled.</p>
            }
          </aside>
        </div>
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
        background: #f5f7fb;
        font-family: 'Segoe UI', system-ui, sans-serif;
        color: #1a1a1a;
      }
      .shell {
        display: flex;
        gap: 1rem;
        align-items: center;
        padding: 0.75rem 1.5rem;
        background: #111;
        color: #fff;
      }
      .user {
        margin-left: auto;
        opacity: 0.85;
        font-size: 0.9rem;
      }
      .shell button {
        background: transparent;
        border: 1px solid #fff;
        color: #fff;
        padding: 0.35rem 0.75rem;
        border-radius: 4px;
        cursor: pointer;
      }
      .page {
        padding: 1.25rem 1.75rem 2.5rem;
        max-width: 1200px;
        margin: 0 auto;
      }
      .crumbs {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        margin-bottom: 1rem;
        color: #5b6577;
        font-size: 0.9rem;
      }
      .crumbs a {
        color: #1a4db3;
        text-decoration: none;
      }
      .header-card {
        display: flex;
        gap: 1rem;
        align-items: center;
        flex-wrap: wrap;
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 1rem 1.25rem;
        margin-bottom: 1rem;
      }
      .avatar {
        width: 3rem;
        height: 3rem;
        border-radius: 50%;
        background: #1a1a1a;
        color: #fff;
        display: grid;
        place-items: center;
        font-weight: 700;
      }
      .header-main {
        flex: 1 1 16rem;
      }
      .name-row {
        display: flex;
        gap: 0.65rem;
        align-items: center;
        flex-wrap: wrap;
      }
      h1 {
        margin: 0;
        font-size: 1.6rem;
      }
      .meta {
        margin: 0.35rem 0 0;
        color: #5b6577;
        display: flex;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .badge {
        display: inline-block;
        padding: 0.15rem 0.55rem;
        border-radius: 999px;
        background: #d9f3ef;
        color: #0f6b5c;
        font-size: 0.8rem;
        font-weight: 600;
      }
      .actions {
        margin-left: auto;
      }
      .primary {
        display: inline-block;
        padding: 0.55rem 1rem;
        border-radius: 6px;
        background: #1a4db3;
        color: #fff;
        font-weight: 600;
        text-decoration: none;
      }
      .status-path {
        list-style: none;
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
        padding: 0;
        margin: 0 0 1rem;
      }
      .status-path li {
        padding: 0.45rem 0.85rem;
        background: #e8eef5;
        color: #5b6577;
        border-radius: 4px;
        font-size: 0.85rem;
        font-weight: 600;
      }
      .status-path li.reached {
        background: #c9d7f5;
        color: #1a4db3;
      }
      .status-path li.current {
        background: #1a4db3;
        color: #fff;
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
        gap: 0.75rem;
        margin-bottom: 1.25rem;
      }
      .tiles article {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 0.85rem 1rem;
      }
      .tiles h2 {
        margin: 0;
        font-size: 0.7rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #5b6577;
      }
      .tile-value {
        margin: 0.35rem 0 0.15rem;
        font-size: 1.35rem;
        font-weight: 700;
      }
      .tile-sub {
        margin: 0;
        color: #6b7280;
        font-size: 0.85rem;
      }
      .columns {
        display: grid;
        grid-template-columns: minmax(12rem, 0.9fr) minmax(18rem, 1.6fr) minmax(12rem, 0.9fr);
        gap: 1rem;
      }
      @media (max-width: 900px) {
        .columns {
          grid-template-columns: 1fr;
        }
      }
      .about,
      .timeline,
      .next-up {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 1rem;
      }
      .about h2,
      .next-up h2 {
        margin: 0 0 0.75rem;
        font-size: 0.8rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #5b6577;
      }
      dl {
        margin: 0;
      }
      dl div {
        margin-bottom: 0.65rem;
      }
      dt {
        font-size: 0.75rem;
        color: #6b7280;
      }
      dd {
        margin: 0.15rem 0 0;
        font-weight: 600;
      }
      dd.unset {
        font-weight: 400;
        color: #9aa3b2;
      }
      .linkish {
        border: none;
        background: none;
        color: #1a4db3;
        padding: 0;
        margin-top: 0.35rem;
        cursor: pointer;
        font: inherit;
      }
      .tabs {
        display: flex;
        gap: 1rem;
        margin-bottom: 0.75rem;
        border-bottom: 1px solid #eef2f7;
      }
      .tab {
        padding: 0.35rem 0;
        color: #6b7280;
        font-weight: 600;
      }
      .tab.active {
        color: #1a4db3;
        border-bottom: 2px solid #1a4db3;
      }
      .month {
        margin: 1rem 0 0.5rem;
        font-size: 0.75rem;
        letter-spacing: 0.04em;
        color: #6b7280;
      }
      .entries {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .entries li {
        display: grid;
        grid-template-columns: 6.5rem 1fr;
        gap: 0.75rem;
        padding: 0.65rem 0;
        border-bottom: 1px solid #f1f5f9;
      }
      .entry-date {
        color: #6b7280;
        font-size: 0.85rem;
      }
      .entries p {
        margin: 0.2rem 0 0;
        color: #4b5563;
      }
      .next-card {
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 0.75rem;
        background: #f8fafc;
      }
      .next-date {
        margin: 0 0 0.35rem;
        font-weight: 700;
      }
      .status {
        color: #555;
      }
      .error {
        color: #b00020;
        background: #fdecea;
        padding: 0.75rem 1rem;
        border-radius: 6px;
      }
      .error.strip {
        margin-bottom: 0.75rem;
      }
    `,
  ],
})
export class LeadDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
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
  /** Default true to match PlayClay About (empties shown as "— not set"). */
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

  signOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/sign-in');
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
    const raw = String(lead.created_date ?? '').trim();
    if (!raw) {
      return '—';
    }
    const created = Date.parse(raw);
    if (Number.isNaN(created)) {
      return '—';
    }
    const dayMs = 24 * 60 * 60 * 1000;
    const days = Math.max(0, Math.floor((Date.now() - created) / dayMs));
    return String(days);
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
