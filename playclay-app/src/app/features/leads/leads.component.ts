import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LeadApiService } from '../../core/api/lead-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { PlayClayApiError } from '../../core/errors/playclay-api.error';
import {
  PlayClayLead,
  displayOrBlank,
  formatLeadCreatedDate,
  leadDisplayName,
  leadEnquirySource,
  leadOwnerDisplay,
  leadRouteId,
} from '../../core/models/lead.model';
import { AppShellComponent } from '../../shared/app-shell.component';

const PAGE_SIZE = 30;

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AppShellComponent],
  template: `
    <app-shell
      pageTitle="List of Leads"
      [countLabel]="total() !== null ? '' + total() : ''"
      [userName]="userName"
    >
      <div class="panel pc-surface">
        <form class="filters" [formGroup]="filterForm" (ngSubmit)="applyFilters()">
          <input
            class="pc-input filter-input"
            type="search"
            formControlName="name"
            placeholder="Enter the Name"
            aria-label="Filter by name"
          />
          <input
            class="pc-input filter-input"
            type="search"
            formControlName="company"
            placeholder="Enter the Company"
            aria-label="Filter by company"
          />
          <button type="submit" class="pc-btn pc-btn-primary search" aria-label="Search">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                fill="currentColor"
                d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
              />
            </svg>
          </button>
        </form>

        @if (loading()) {
          <p class="pc-status" role="status">Loading leads…</p>
        } @else if (errorMessage()) {
          <p class="pc-error" role="alert">{{ errorMessage() }}</p>
        } @else if (leads().length === 0) {
          <p class="pc-status">There are no leads to show.</p>
        } @else if (filteredLeads().length === 0) {
          <p class="pc-status">No leads match your filters.</p>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Source</th>
                  <th>Lead status</th>
                  <th>Lead owner</th>
                  <th>Created date</th>
                </tr>
              </thead>
              <tbody>
                @for (lead of filteredLeads(); track leadRouteId(lead)) {
                  <tr>
                    <td>
                      <a
                        [routerLink]="['/leads', leadRouteId(lead)]"
                        class="name-link"
                        [attr.aria-label]="'Open lead ' + (nameOf(lead) || 'unnamed')"
                      >
                        {{ nameOf(lead) || 'Unnamed lead' }}
                      </a>
                    </td>
                    <td>{{ blank(lead.company) }}</td>
                    <td>{{ blank(lead.email) }}</td>
                    <td>{{ blank(lead.phone) }}</td>
                    <td>{{ sourceOf(lead) }}</td>
                    <td>
                      @if (blank(lead.lead_status); as status) {
                        @if (status) {
                          <span class="pc-badge" [attr.data-status]="status">{{ status }}</span>
                        }
                      }
                    </td>
                    <td>{{ ownerOf(lead) }}</td>
                    <td class="date">{{ createdOf(lead) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <nav class="pager" aria-label="Pagination">
            <button
              type="button"
              class="pc-btn pc-btn-secondary"
              [disabled]="page() <= 1"
              (click)="goToPage(page() - 1)"
            >
              Previous
            </button>
            <span class="page-label">Page {{ page() }} of {{ totalPages() }}</span>
            <button
              type="button"
              class="pc-btn pc-btn-secondary"
              [disabled]="page() >= totalPages()"
              (click)="goToPage(page() + 1)"
            >
              Next
            </button>
          </nav>
        }
      </div>
    </app-shell>
  `,
  styles: [
    `
      .panel {
        padding: var(--pc-space-5);
      }
      .filters {
        display: flex;
        flex-wrap: wrap;
        gap: var(--pc-space-3);
        margin-bottom: var(--pc-space-5);
        align-items: center;
      }
      .filter-input {
        flex: 1 1 14rem;
        min-width: 12rem;
        border-radius: var(--pc-radius-pill);
        background: var(--pc-color-surface);
        border-color: var(--pc-color-border-strong);
      }
      .search {
        width: 2.6rem;
        height: 2.6rem;
        padding: 0;
        border-radius: 10px;
      }
      .table-wrap {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.9rem;
      }
      th,
      td {
        padding: 0.95rem 0.85rem;
        text-align: left;
        border-bottom: 1px solid var(--pc-color-border);
        vertical-align: middle;
      }
      th {
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--pc-color-navy);
        background: #f7f9fc;
      }
      tbody tr:last-child td {
        border-bottom: none;
      }
      tbody tr:hover td {
        background: #fafbfd;
      }
      .name-link {
        font-weight: 600;
        color: var(--pc-color-navy);
        text-decoration: none;
      }
      .name-link:hover {
        color: var(--pc-color-navy);
        text-decoration: underline;
      }
      .date {
        color: var(--pc-color-ink-muted);
        white-space: nowrap;
      }
      .pager {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--pc-space-4);
        margin-top: var(--pc-space-5);
      }
      .page-label {
        font-size: 0.9rem;
        color: var(--pc-color-ink-muted);
      }
    `,
  ],
})
export class LeadsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly leadsApi = inject(LeadApiService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly pageSize = PAGE_SIZE;
  readonly userName = this.auth.getUserName() ?? '';

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly leads = signal<PlayClayLead[]>([]);
  readonly total = signal<number | null>(null);
  readonly page = signal(1);
  readonly nameFilter = signal('');
  readonly companyFilter = signal('');

  readonly filterForm = this.fb.nonNullable.group({
    name: [''],
    company: [''],
  });

  readonly totalPages = computed(() => {
    const t = this.total();
    if (t === null || t <= 0) {
      return 1;
    }
    return Math.max(1, Math.ceil(t / PAGE_SIZE));
  });

  readonly filteredLeads = computed(() => {
    const nameQ = this.nameFilter().trim().toLowerCase();
    const companyQ = this.companyFilter().trim().toLowerCase();
    return this.leads().filter((lead) => {
      const nameOk = !nameQ || leadDisplayName(lead).toLowerCase().includes(nameQ);
      const companyOk =
        !companyQ || displayOrBlank(lead.company).toLowerCase().includes(companyQ);
      return nameOk && companyOk;
    });
  });

  ngOnInit(): void {
    this.loadPage(1);
  }

  applyFilters(): void {
    const { name, company } = this.filterForm.getRawValue();
    this.nameFilter.set(name);
    this.companyFilter.set(company);
  }

  goToPage(next: number): void {
    if (next < 1 || next > this.totalPages()) {
      return;
    }
    this.loadPage(next);
  }

  nameOf = leadDisplayName;
  sourceOf = leadEnquirySource;
  ownerOf = leadOwnerDisplay;
  blank = displayOrBlank;
  leadRouteId = leadRouteId;
  createdOf = (lead: PlayClayLead) => formatLeadCreatedDate(lead.created_date);

  private loadPage(page: number): void {
    if (!this.auth.isSignedIn()) {
      this.loading.set(false);
      this.errorMessage.set('Session expired. Please sign in again.');
      void this.router.navigateByUrl('/sign-in');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.leadsApi
      .list({ offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE })
      .subscribe({
        next: (result) => {
          this.leads.set(result.leads);
          this.total.set(result.total);
          this.page.set(page);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.leads.set([]);
          this.total.set(null);
          this.loading.set(false);
          this.errorMessage.set(
            err instanceof PlayClayApiError
              ? err.message
              : err instanceof Error
                ? err.message
                : 'Leads could not be loaded',
          );
        },
      });
  }
}
