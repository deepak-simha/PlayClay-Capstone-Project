import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PlayClayApiError } from '../../core/errors/playclay-api.error';
import { PlayClayActivity } from '../../core/models/activity.model';
import { PlayClayLead, leadDisplayName } from '../../core/models/lead.model';
import { AppShellComponent } from '../../shared/app-shell.component';
import { ActivityAnalysisResult } from './analysis/activity-analysis.service';
import { AnalysisFacadeService } from './analysis/analysis-facade.service';
import { FitResult, FitService } from './analysis/fit.service';
import {
  AiSummaryResult,
  NextActionDecision,
  NextActionResult,
  RisksGapsResult,
} from './analysis/grounded.types';
import { NextActionDecisionService } from './analysis/next-action-decision.service';
import { SnapshotResult } from './analysis/snapshot.service';
import { SectionCardComponent } from './sections/section-card.component';

@Component({
  selector: 'app-analysis-page',
  standalone: true,
  imports: [RouterLink, SectionCardComponent, DatePipe, AppShellComponent],
  template: `
    <app-shell [userName]="userName">
      <p class="back-link">
        <a [routerLink]="['/leads', leadId]">← Back to Lead Details</a>
      </p>

      <div class="title-row">
        <div>
          <h1>Lead Analysis</h1>
          <p class="sub">{{ leadName() || 'Lead ' + leadId }}</p>
          <p class="meta-line">
            Analysed: {{ generatedAtLabel() }} · ICP rules: {{ icpRulesVersion() }}
          </p>
        </div>
      </div>

      @if (loading()) {
        <p class="pc-status">Loading analysis…</p>
      } @else if (pageError()) {
        <p class="pc-error" role="alert">{{ pageError() }}</p>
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
                @for (entry of act.timeline; track entry.key) {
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
            [emptyMessage]="summaryEmptyMessage()"
          >
            @if (activityError()) {
              <p class="gap">Activity data was missing.</p>
            }
            @if (summary()?.enoughData) {
              <ul class="grounded">
                @for (s of summary()!.statements; track s.text) {
                  <li>
                    <p>{{ s.text }}</p>
                    <div class="chips">
                      @for (ref of s.sourceRefs; track ref) {
                        <span class="chip">{{ ref }}</span>
                      }
                    </div>
                  </li>
                }
              </ul>
            }
          </app-section-card>

          <app-section-card
            title="Risks and gaps"
            [emptyMessage]="risksEmptyMessage()"
          >
            @if (activityError()) {
              <p class="gap">Activity data was missing.</p>
            }
            @if (risks()?.noneFound) {
              <p class="ok">No risks or gaps were found.</p>
            } @else if (risks()) {
              <ul class="grounded">
                @for (risk of risks()!.risks; track risk.id) {
                  <li class="risk-row">
                    <div>
                      <p><strong>Risk:</strong> {{ risk.text }}</p>
                      <div class="chips">
                        @for (ref of risk.sourceRefs; track ref) {
                          <span class="chip risk">{{ ref }}</span>
                        }
                      </div>
                    </div>
                  </li>
                }
              </ul>
            }
          </app-section-card>

          <app-section-card
            title="Next best action"
            [emptyMessage]="nextActionEmptyMessage()"
          >
            @if (activityError()) {
              <p class="gap">Activity data was missing.</p>
            }
            @if (nextAction()?.enoughData) {
              <p class="nba">
                Suggested:
                <span class="nba-action">{{ nextAction()!.actionLabel }}</span>
              </p>
              <p class="nba-reason">
                <strong>Reason:</strong> {{ nextAction()!.reason?.text }}
              </p>
              @if (nextAction()!.reason?.sourceRefs?.length) {
                <div class="chips">
                  @for (ref of nextAction()!.reason!.sourceRefs; track ref) {
                    <span class="chip">{{ ref }}</span>
                  }
                </div>
              }
              @if (decision()) {
                <p class="ok">
                  Recorded {{ decision()!.decision }} at
                  {{ decision()!.decidedAt | date: 'medium' }}
                </p>
              } @else {
                <div class="decision-row">
                  <button type="button" class="pc-btn pc-btn-primary" (click)="onAccept()">
                    Accept
                  </button>
                  <button type="button" class="pc-btn pc-btn-secondary" (click)="onDismiss()">
                    Dismiss
                  </button>
                </div>
                @if (decisionError()) {
                  <p class="pc-error strip" role="alert">{{ decisionError() }}</p>
                }
              }
            }
          </app-section-card>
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
      .back-link {
        margin: 0 0 0.4rem;
      }
      .back-link a {
        color: var(--pc-color-link);
        font-weight: 600;
        text-decoration: none;
        font-size: 0.88rem;
      }
      .back-link a:hover {
        text-decoration: underline;
      }
      .title-row {
        margin-bottom: 0.75rem;
      }
      h1 {
        margin: 0;
        font-size: 1.45rem;
        font-family: var(--pc-font-display);
        color: var(--pc-color-navy);
        letter-spacing: -0.02em;
      }
      .sub {
        margin: 0.2rem 0 0;
        color: var(--pc-color-ink);
        font-size: 0.95rem;
        font-weight: 600;
      }
      .meta-line {
        margin: 0.15rem 0 0;
        color: var(--pc-color-ink-muted);
        font-size: 0.82rem;
      }
      /* Single column — matches reference screenshots and avoids empty
         space when Snapshot/Fit heights differ in a two-column row. */
      .grid {
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
      }
      .facts {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
        gap: 0.55rem;
        margin: 0 0 0.55rem;
      }
      dt {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--pc-color-ink-muted);
      }
      dd {
        margin: 0.25rem 0 0;
        font-weight: 700;
        color: var(--pc-color-navy);
      }
      .gap {
        margin: 0;
        color: var(--pc-color-warn);
        background: var(--pc-color-warn-bg);
        padding: 0.5rem 0.65rem;
        border-radius: var(--pc-radius-sm);
        font-size: 0.9rem;
      }
      .ok {
        margin: 0;
        color: var(--pc-color-success);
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
        padding: 0.3rem 0;
        border-bottom: 1px solid #f1f5f9;
        font-size: 0.88rem;
      }
      .criteria em {
        font-style: normal;
        font-weight: 600;
        color: var(--pc-color-primary);
      }
      .criteria em[data-result='Missing'],
      .criteria em[data-result='Not available'] {
        color: var(--pc-color-warn);
      }
      .criteria em[data-result='No match'] {
        color: var(--pc-color-danger);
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
        color: var(--pc-color-ink-muted);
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
        color: var(--pc-color-ink-muted);
      }
      .back {
        margin-top: var(--pc-space-5);
      }
      .grounded {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .grounded li {
        padding: 0.35rem 0;
        border-bottom: 1px solid #f1f5f9;
      }
      .grounded p {
        margin: 0 0 0.2rem;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
        margin-top: 0.45rem;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        padding: 0.15rem 0.55rem;
        border-radius: var(--pc-radius-pill);
        border: 1px solid var(--pc-color-border-strong);
        background: #f8fafc;
        color: var(--pc-color-ink-muted);
        font-size: 0.72rem;
        font-weight: 600;
      }
      .chip.risk {
        border-color: #f0c2c2;
        background: #fff5f5;
        color: #9b2c2c;
      }
      .risk-row {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
      }
      .nba {
        margin: 0 0 0.65rem;
        font-size: 1.05rem;
      }
      .nba-action {
        color: var(--pc-color-link);
        font-weight: 700;
      }
      .nba-reason {
        margin: 0;
        color: var(--pc-color-ink);
        line-height: 1.5;
      }
      .decision-row {
        display: flex;
        gap: 0.65rem;
        margin-top: 1rem;
      }
      .strip {
        margin-top: 0.65rem;
      }
    `,
  ],
})
export class AnalysisPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly analysisFacade = inject(AnalysisFacadeService);
  private readonly fitService = inject(FitService);
  private readonly decisionService = inject(NextActionDecisionService);

  readonly userName = this.auth.getUserName() ?? '';
  readonly leadId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly icpRulesVersion = signal(this.fitService.rulesVersion);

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

  summaryEmptyMessage = () => {
    const summary = this.summary();
    const base =
      summary?.unavailableMessage ??
      (summary && !summary.enoughData ? 'Not enough data for an AI summary.' : null);
    return this.withMissingActivityNote(base);
  };

  risksEmptyMessage = () => this.withMissingActivityNote(this.risks()?.unavailableMessage ?? null);

  nextActionEmptyMessage = () => {
    const next = this.nextAction();
    const base =
      next?.unavailableMessage ??
      (next && !next.enoughData ? 'Not enough data for a next best action.' : null);
    return this.withMissingActivityNote(base);
  };

  private withMissingActivityNote(message: string | null): string | null {
    if (!this.activityError()) {
      return message;
    }
    if (!message) {
      return null;
    }
    return `${message} Activity data was missing.`;
  }

  ngOnInit(): void {
    if (!this.leadId) {
      this.loading.set(false);
      this.pageError.set('Lead could not be loaded');
      return;
    }

    this.analysisFacade.load(this.leadId).subscribe({
      next: ({ entry }) => {
        this.lead.set(entry.lead);
        this.activities.set(entry.activities);
        this.activityError.set(entry.activityError);
        this.snapshot.set(entry.snapshot);
        this.fit.set(entry.fit);
        this.activity.set(entry.activity);
        this.summary.set(entry.summary);
        this.risks.set(entry.risks);
        this.nextAction.set(entry.nextAction);
        this.decision.set(this.decisionService.get(this.leadId));
        this.generatedAt.set(new Date(entry.generatedAt));
        this.icpRulesVersion.set(entry.icpRulesVersion);
        this.loading.set(false);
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

}
