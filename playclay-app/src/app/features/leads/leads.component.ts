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

const PAGE_SIZE = 30;

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  template: `
    <header class="shell">
      <strong>PlayClay</strong>
      <span class="user">{{ userName }}</span>
      <button type="button" (click)="signOut()">Sign out</button>
    </header>

    <section class="page">
      <div class="title-row">
        <h1>List of Leads</h1>
        @if (total() !== null && !errorMessage()) {
          <span class="count" aria-label="Total leads">{{ total() }}</span>
        }
      </div>

      <form class="filters" [formGroup]="filterForm" (ngSubmit)="applyFilters()">
        <input type="search" formControlName="name" placeholder="Enter the Name" aria-label="Filter by name" />
        <input
          type="search"
          formControlName="company"
          placeholder="Enter the Company"
          aria-label="Filter by company"
        />
        <button type="submit" class="search-btn" aria-label="Search">Search</button>
      </form>

      @if (loading()) {
        <p class="status">Loading leads…</p>
      } @else if (errorMessage()) {
        <p class="error" role="alert">{{ errorMessage() }}</p>
      } @else if (filteredLeads().length === 0) {
        <p class="status" role="status">There are no leads to show.</p>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Company</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Enquiry Source</th>
                <th>Lead Status</th>
                <th>Lead Owner</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              @for (lead of filteredLeads(); track leadRouteId(lead)) {
                <tr>
                  <td>
                    <a [routerLink]="['/leads', leadRouteId(lead)]">{{ nameOf(lead) || '—' }}</a>
                  </td>
                  <td>{{ blank(lead.company) }}</td>
                  <td>{{ blank(lead.email) }}</td>
                  <td>{{ blank(lead.phone) }}</td>
                  <td>{{ blank(sourceOf(lead)) }}</td>
                  <td>
                    @if (blank(lead.lead_status)) {
                      <span class="badge" [attr.data-status]="blank(lead.lead_status)">{{
                        blank(lead.lead_status)
                      }}</span>
                    }
                  </td>
                  <td>{{ blank(ownerOf(lead)) }}</td>
                  <td>{{ createdOf(lead) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (totalPages() > 1) {
          <nav class="pager" aria-label="Leads pagination">
            <button type="button" [disabled]="page() <= 1" (click)="goToPage(page() - 1)">Previous</button>
            <span>{{ page() }} of {{ totalPages() }} pages ({{ pageSize }} items)</span>
            <button type="button" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)">
              Next
            </button>
          </nav>
        }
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
        padding: 1.5rem 1.75rem 2.5rem;
        max-width: 1200px;
        margin: 0 auto;
      }
      .title-row {
        display: flex;
        align-items: baseline;
        gap: 0.75rem;
        margin-bottom: 1.25rem;
      }
      h1 {
        margin: 0;
        font-size: 1.75rem;
        font-weight: 700;
      }
      .count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 2rem;
        padding: 0.15rem 0.55rem;
        border-radius: 999px;
        background: #e8eefc;
        color: #1a4db3;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .filters {
        display: flex;
        flex-wrap: wrap;
        gap: 0.65rem;
        margin-bottom: 1.25rem;
      }
      .filters input {
        flex: 1 1 12rem;
        max-width: 18rem;
        padding: 0.55rem 0.75rem;
        border: 1px solid #cfd6e4;
        border-radius: 6px;
        background: #fff;
        font-size: 0.95rem;
      }
      .search-btn {
        padding: 0.55rem 1rem;
        border: none;
        border-radius: 6px;
        background: #1a4db3;
        color: #fff;
        font-weight: 600;
        cursor: pointer;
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
      .table-wrap {
        overflow-x: auto;
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.9rem;
      }
      th,
      td {
        text-align: left;
        padding: 0.75rem 0.85rem;
        border-bottom: 1px solid #eef2f7;
        vertical-align: middle;
      }
      th {
        font-size: 0.75rem;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        color: #5b6577;
        background: #f8fafc;
        white-space: nowrap;
      }
      tbody tr:hover {
        background: #f7f9fc;
      }
      td a {
        color: #1a4db3;
        font-weight: 600;
        text-decoration: none;
      }
      td a:hover {
        text-decoration: underline;
      }
      .badge {
        display: inline-block;
        padding: 0.15rem 0.55rem;
        border-radius: 999px;
        background: #e8eefc;
        color: #1a4db3;
        font-size: 0.8rem;
        font-weight: 600;
      }
      .badge[data-status='Working'] {
        background: #f3e7d3;
        color: #8a5a12;
      }
      .badge[data-status='Contacted'] {
        background: #d9eef8;
        color: #0b6a8a;
      }
      .badge[data-status='Open'] {
        background: #e6f4ea;
        color: #137333;
      }
      .pager {
        display: flex;
        align-items: center;
        gap: 1rem;
        margin-top: 1rem;
        font-size: 0.9rem;
        color: #555;
      }
      .pager button {
        padding: 0.4rem 0.75rem;
        border: 1px solid #cfd6e4;
        border-radius: 6px;
        background: #fff;
        cursor: pointer;
      }
      .pager button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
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

  signOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/sign-in');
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
    const orgId = this.auth.getOrganizationId();
    const token = this.auth.getToken();
    if (!orgId || !token) {
      this.loading.set(false);
      this.errorMessage.set('Session expired. Please sign in again.');
      void this.router.navigateByUrl('/sign-in');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.leadsApi
      .list(orgId, token, { offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE })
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
