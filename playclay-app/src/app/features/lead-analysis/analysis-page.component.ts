import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LeadDetailFacade } from '../../core/api/lead-detail.facade';
import { AuthService } from '../../core/auth/auth.service';
import { PlayClayApiError } from '../../core/errors/playclay-api.error';
import { PlayClayActivity } from '../../core/models/activity.model';
import { PlayClayLead, leadDisplayName } from '../../core/models/lead.model';
import {
  ActivityAnalysisResult,
  ActivityAnalysisService,
} from './analysis/activity-analysis.service';
import { AiSummaryService } from './analysis/ai-summary.service';
import { FitResult, FitService } from './analysis/fit.service';
import {
  AiSummaryResult,
  NextActionDecision,
  NextActionResult,
  RisksGapsResult,
} from './analysis/grounded.types';
import { NextActionDecisionService } from './analysis/next-action-decision.service';
import { NextActionService } from './analysis/next-action.service';
import { RisksGapsService } from './analysis/risks-gaps.service';
import { SnapshotResult, SnapshotService } from './analysis/snapshot.service';
import { SectionCardComponent } from './sections/section-card.component';

@Component({
  selector: 'app-analysis-page',
  standalone: true,
  imports: [RouterLink, SectionCardComponent, DatePipe],
  template: `
    <header class="shell">
      <strong>PlayClay</strong>
      <span class="user">{{ userName }}</span>
      <button type="button" (click)="signOut()">Sign out</button>
    </header>

    <section class="page">
      <nav class="crumbs" aria-label="Breadcrumb">
        <a routerLink="/leads">Leads</a>
        <span aria-hidden="true">›</span>
        <a [routerLink]="['/leads', leadId]">{{ leadName() || 'Lead' }}</a>
        <span aria-hidden="true">›</span>
        <span>Analysis</span>
      </nav>

      <div class="title-row">
        <div>
          <h1>Lead Analysis</h1>
          <p class="sub">{{ leadName() || 'Lead ' + leadId }}</p>
        </div>
        <div class="meta">
          <div>Analysed: {{ generatedAtLabel() }}</div>
          <div>ICP rules: {{ icpRulesVersion }}</div>
        </div>
      </div>

      @if (loading()) {
        <p class="status">Loading analysis…</p>
      } @else if (pageError()) {
        <p class="error" role="alert">{{ pageError() }}</p>
        <a [routerLink]="['/leads', leadId]">Back to details</a>
      } @else {
        <div class="grid">
          <app-section-card
            title="Snapshot"
            [badge]="snapshot() ? snapshot()!.completenessPercent + '% complete' : ''"
          >
            @if (snapshot(); as snap) {
              <dl class="facts">
                <div>
                  <dt>Status</dt>
                  <dd>{{ snap.status || '—' }}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{{ snap.source || '—' }}</dd>
                </div>
                <div>
                  <dt>Owner</dt>
                  <dd>{{ snap.ownerMissing ? 'Missing' : snap.owner }}</dd>
                </div>
                <div>
                  <dt>Lead age</dt>
                  <dd>{{ snap.leadAgeDays === null ? '—' : snap.leadAgeDays + ' days' }}</dd>
                </div>
              </dl>
              @if (snap.missingFields.length) {
                <p class="gap">Missing: {{ snap.missingFields.join(', ') }}</p>
              } @else {
                <p class="ok">All completeness fields are filled.</p>
              }
            }
          </app-section-card>

          <app-section-card title="Fit" [badge]="fit()?.band || ''">
            @if (fit(); as fitResult) {
              <p class="score">
                {{
                  fitResult.scorePercent === null
                    ? 'Not enough data'
                    : fitResult.scorePercent + '% — ' + fitResult.band
                }}
              </p>
              <ul class="criteria">
                @for (c of fitResult.criteria; track c.id) {
                  <li>
                    <strong>{{ c.label }}</strong>
                    <span>{{ c.value || '—' }}</span>
                    <em [attr.data-result]="c.result">{{ c.result }}</em>
                  </li>
                }
                @for (c of fitResult.unavailable; track c.id) {
                  <li>
                    <strong>{{ c.label }}</strong>
                    <span>—</span>
                    <em data-result="Not available">Not available</em>
                  </li>
                }
              </ul>
            }
          </app-section-card>

          <app-section-card
            title="Activity"
            [error]="activityError()"
            [emptyMessage]="activityEmptyMessage()"
          >
            @if (activity(); as act) {
              <table class="trends">
                <thead>
                  <tr>
                    <th>Channel</th>
                    <th>30d</th>
                    <th>60d</th>
                    <th>90d</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of act.trends; track row.channel) {
                    <tr>
                      <td>{{ row.label }}</td>
                      <td>{{ row.d30 }}</td>
                      <td>{{ row.d60 }}</td>
                      <td>{{ row.d90 }}</td>
                    </tr>
                  }
                </tbody>
              </table>
              <h3 class="mini">Timeline</h3>
              <ul class="timeline">
                @for (entry of act.timeline.slice(0, 8); track entry.key) {
                  <li>
                    <span>{{ entry.dateLabel }}</span>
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
          </app-section-card>

          <app-section-card
            title="AI summary"
            [emptyMessage]="
              summary() && !summary()!.enoughData ? 'Not enough data for an AI summary.' : null
            "
          >
            @if (summary()?.enoughData) {
              <ul class="grounded">
                @for (s of summary()!.statements; track s.text) {
                  <li>
                    <p>{{ s.text }}</p>
                    <span class="sources">Sources: {{ s.sourceRefs.join(', ') }}</span>
                  </li>
                }
              </ul>
            }
          </app-section-card>

          <app-section-card title="Risks and gaps">
            @if (risks()?.noneFound) {
              <p class="ok">No risks or gaps were found.</p>
            } @else if (risks()) {
              <ul class="grounded">
                @for (risk of risks()!.risks; track risk.id) {
                  <li>
                    <p>{{ risk.text }}</p>
                    <span class="sources">Sources: {{ risk.sourceRefs.join(', ') }}</span>
                  </li>
                }
              </ul>
            }
          </app-section-card>

          <app-section-card
            title="Next best action"
            [emptyMessage]="
              nextAction() && !nextAction()!.enoughData
                ? 'Not enough data for a next best action.'
                : null
            "
          >
            @if (nextAction()?.enoughData) {
              <p class="score">{{ nextAction()!.actionLabel }}</p>
              <p>{{ nextAction()!.reason?.text }}</p>
              <span class="sources"
                >Sources: {{ nextAction()!.reason?.sourceRefs?.join(', ') }}</span
              >
              @if (decision()) {
                <p class="ok">
                  Recorded {{ decision()!.decision }} at
                  {{ decision()!.decidedAt | date: 'medium' }}
                </p>
              } @else {
                <div class="decision-row">
                  <button type="button" class="accept" (click)="onAccept()">Accept</button>
                  <button type="button" class="dismiss" (click)="onDismiss()">Dismiss</button>
                </div>
                @if (decisionError()) {
                  <p class="error strip" role="alert">{{ decisionError() }}</p>
                }
              }
            }
          </app-section-card>
        </div>

        <p class="back">
          <a [routerLink]="['/leads', leadId]">Back to details</a>
        </p>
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
      .title-row {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.25rem;
      }
      h1 {
        margin: 0;
        font-size: 1.75rem;
      }
      .sub {
        margin: 0.25rem 0 0;
        color: #5b6577;
      }
      .meta {
        color: #5b6577;
        font-size: 0.85rem;
        text-align: right;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
      }
      @media (max-width: 800px) {
        .grid {
          grid-template-columns: 1fr;
        }
      }
      .facts {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.75rem;
        margin: 0 0 0.75rem;
      }
      dt {
        font-size: 0.75rem;
        color: #6b7280;
      }
      dd {
        margin: 0.15rem 0 0;
        font-weight: 600;
      }
      .gap {
        margin: 0;
        color: #8a5a12;
        background: #fff7e8;
        padding: 0.5rem 0.65rem;
        border-radius: 6px;
        font-size: 0.9rem;
      }
      .ok {
        margin: 0;
        color: #137333;
        font-size: 0.9rem;
      }
      .score {
        margin: 0 0 0.75rem;
        font-size: 1.2rem;
        font-weight: 700;
      }
      .criteria {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .criteria li {
        display: grid;
        grid-template-columns: 7.5rem 1fr auto;
        gap: 0.5rem;
        padding: 0.4rem 0;
        border-bottom: 1px solid #f1f5f9;
        font-size: 0.9rem;
      }
      .criteria em {
        font-style: normal;
        font-weight: 600;
        color: #1a4db3;
      }
      .criteria em[data-result='Missing'],
      .criteria em[data-result='Not available'] {
        color: #8a5a12;
      }
      .criteria em[data-result='No match'] {
        color: #b00020;
      }
      .trends {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.9rem;
        margin-bottom: 0.75rem;
      }
      .trends th,
      .trends td {
        text-align: left;
        padding: 0.35rem 0.4rem;
        border-bottom: 1px solid #eef2f7;
      }
      .mini {
        margin: 0.5rem 0;
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #6b7280;
      }
      .timeline {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .timeline li {
        display: grid;
        grid-template-columns: 5.5rem 1fr;
        gap: 0.5rem;
        padding: 0.4rem 0;
        border-bottom: 1px solid #f1f5f9;
        font-size: 0.9rem;
      }
      .timeline p {
        margin: 0.15rem 0 0;
        color: #4b5563;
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
      .back {
        margin-top: 1.25rem;
      }
      .back a {
        color: #1a4db3;
      }
      .grounded {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .grounded li {
        padding: 0.45rem 0;
        border-bottom: 1px solid #f1f5f9;
      }
      .grounded p {
        margin: 0 0 0.2rem;
      }
      .sources {
        display: block;
        color: #6b7280;
        font-size: 0.8rem;
        margin-top: 0.35rem;
      }
      .decision-row {
        display: flex;
        gap: 0.5rem;
        margin-top: 0.85rem;
      }
      .accept,
      .dismiss {
        border: none;
        border-radius: 6px;
        padding: 0.45rem 0.85rem;
        cursor: pointer;
        font-weight: 600;
      }
      .accept {
        background: #1a4db3;
        color: #fff;
      }
      .dismiss {
        background: #e8eef5;
        color: #1a1a1a;
      }
      .error.strip {
        margin-top: 0.65rem;
      }
    `,
  ],
})
export class AnalysisPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly facade = inject(LeadDetailFacade);
  private readonly snapshotService = inject(SnapshotService);
  private readonly fitService = inject(FitService);
  private readonly activityService = inject(ActivityAnalysisService);
  private readonly summaryService = inject(AiSummaryService);
  private readonly risksService = inject(RisksGapsService);
  private readonly nextActionService = inject(NextActionService);
  private readonly decisionService = inject(NextActionDecisionService);

  readonly userName = this.auth.getUserName() ?? '';
  readonly leadId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly icpRulesVersion = this.fitService.rulesVersion;

  readonly loading = signal(true);
  readonly pageError = signal<string | null>(null);
  readonly lead = signal<PlayClayLead | null>(null);
  readonly activities = signal<PlayClayActivity[]>([]);
  readonly activityError = signal<string | null>(null);
  readonly snapshot = signal<SnapshotResult | null>(null);
  readonly fit = signal<FitResult | null>(null);
  readonly activity = signal<ActivityAnalysisResult | null>(null);
  readonly summary = signal<AiSummaryResult | null>(null);
  readonly risks = signal<RisksGapsResult | null>(null);
  readonly nextAction = signal<NextActionResult | null>(null);
  readonly decision = signal<NextActionDecision | null>(null);
  readonly decisionError = signal<string | null>(null);
  readonly generatedAt = signal<Date | null>(null);

  leadName = () => {
    const lead = this.lead();
    return lead ? leadDisplayName(lead) : '';
  };

  generatedAtLabel = () => {
    const at = this.generatedAt();
    return at
      ? at.toLocaleString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—';
  };

  activityEmptyMessage = () => {
    if (this.activityError()) {
      return null;
    }
    return this.activity()?.empty ? 'No activity yet' : null;
  };

  ngOnInit(): void {
    if (!this.leadId) {
      this.loading.set(false);
      this.pageError.set('Lead could not be loaded');
      return;
    }

    this.facade.load(this.leadId).subscribe({
      next: (result) => {
        this.lead.set(result.lead);
        this.activities.set(result.activities);
        this.activityError.set(result.activityError);
        this.snapshot.set(this.snapshotService.compute(result.lead));
        this.fit.set(this.fitService.compute(result.lead));
        this.activity.set(
          this.activityService.compute(result.activities, result.lead.created_date),
        );
        this.summary.set(this.summaryService.compute(result.lead, result.activities));
        this.nextAction.set(this.nextActionService.compute(result.lead, result.activities));
        this.decision.set(this.decisionService.get(this.leadId));
        this.generatedAt.set(new Date());
        this.loading.set(false);

        this.risksService.compute(result.lead, result.activities).subscribe({
          next: (risks) => this.risks.set(risks),
          error: () =>
            this.risks.set({
              risks: [
                {
                  id: 'risks-load',
                  text: 'Risks could not be fully evaluated.',
                  sourceRefs: [],
                },
              ],
              noneFound: false,
            }),
        });
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.pageError.set(
          err instanceof PlayClayApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Lead could not be loaded',
        );
      },
    });
  }

  onAccept(): void {
    this.recordDecision('accept');
  }

  onDismiss(): void {
    this.recordDecision('dismiss');
  }

  private recordDecision(decision: 'accept' | 'dismiss'): void {
    const actionId = this.nextAction()?.actionId;
    if (!actionId) {
      return;
    }
    try {
      this.decisionError.set(null);
      this.decision.set(this.decisionService.record(this.leadId, decision, actionId));
    } catch {
      this.decisionError.set('The decision was not recorded.');
    }
  }

  signOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/sign-in');
  }
}
