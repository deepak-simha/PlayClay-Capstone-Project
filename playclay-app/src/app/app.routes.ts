import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { SignInComponent } from './features/sign-in/sign-in.component';
import { LeadsComponent } from './features/leads/leads.component';
import { LeadDetailComponent } from './features/lead-detail/lead-detail.component';
import { AnalysisPageComponent } from './features/lead-analysis/analysis-page.component';

/**
 * App routes (design.md §6.1). Auth guard on product pages (T5).
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'sign-in' },
  { path: 'sign-in', component: SignInComponent },
  { path: 'leads', component: LeadsComponent, canActivate: [authGuard] },
  { path: 'leads/:id', component: LeadDetailComponent, canActivate: [authGuard] },
  {
    path: 'leads/:id/analysis',
    component: AnalysisPageComponent,
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: 'sign-in' },
];
