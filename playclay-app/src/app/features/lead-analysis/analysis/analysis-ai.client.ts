import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { withRequestTimeout } from '../../../core/http/request-timeout';
import { PlayClayActivity } from '../../../core/models/activity.model';
import { PlayClayLead } from '../../../core/models/lead.model';
import {
  AiSummaryResult,
  NextActionResult,
  RisksGapsResult,
} from './grounded.types';

export type AnalysisAiSection = 'summary' | 'risks' | 'next-action';

export interface AnalysisAiRequest {
  leadId: string;
  lead?: PlayClayLead;
  activities?: PlayClayActivity[];
  options?: Record<string, unknown>;
}

export type AiSectionOutcome<T> =
  | { status: 'ok'; data: T }
  | { status: 'unavailable'; message: string };

interface BffOk<T> {
  status: 'ok';
  data: T;
}

interface BffUnavailable {
  status: 'unavailable' | 'error';
  message?: string;
}

/**
 * SPA client for Capstone BFF AI routes (T15/T30).
 * Never calls Bedrock or PlayClay directly (R-AI6 / R23).
 */
@Injectable({ providedIn: 'root' })
export class AnalysisAiClient {
  private readonly http = inject(HttpClient);

  private get base(): string {
    return environment.bffBaseUrl.replace(/\/$/, '');
  }

  previewInput(body: AnalysisAiRequest): Observable<{ status: string; input: unknown }> {
    return this.http
      .post<{ status: string; input: unknown }>(
        `${this.base}/v1/analysis/preview-input`,
        body,
        { withCredentials: true },
      )
      .pipe(withRequestTimeout());
  }

  summary(body: AnalysisAiRequest): Observable<AiSectionOutcome<AiSummaryResult>> {
    return this.postSection<AiSummaryResult>('summary', body);
  }

  risks(body: AnalysisAiRequest): Observable<AiSectionOutcome<RisksGapsResult>> {
    return this.postSection<RisksGapsResult>('risks', body);
  }

  nextAction(body: AnalysisAiRequest): Observable<AiSectionOutcome<NextActionResult>> {
    return this.postSection<NextActionResult>('next-action', body);
  }

  /** @deprecated use summary/risks/nextAction */
  invokeSection(section: AnalysisAiSection, body: AnalysisAiRequest): Observable<unknown> {
    return this.http
      .post(`${this.base}/v1/analysis/${section}`, body, {
        withCredentials: true,
      })
      .pipe(withRequestTimeout());
  }

  private postSection<T>(
    section: AnalysisAiSection,
    body: AnalysisAiRequest,
  ): Observable<AiSectionOutcome<T>> {
    return this.http
      .post<BffOk<T> | BffUnavailable>(`${this.base}/v1/analysis/${section}`, body, {
        withCredentials: true,
      })
      .pipe(
        withRequestTimeout(),
        map((res) => {
          if (res.status === 'ok' && 'data' in res) {
            return { status: 'ok' as const, data: res.data };
          }
          return {
            status: 'unavailable' as const,
            message: (res as BffUnavailable).message ?? 'AI section unavailable',
          };
        }),
        catchError((err: unknown) => {
          const message =
            err &&
            typeof err === 'object' &&
            'error' in err &&
            err.error &&
            typeof err.error === 'object' &&
            'message' in err.error
              ? String((err.error as { message: string }).message)
              : 'AI section unavailable';
          return of({ status: 'unavailable' as const, message });
        }),
      );
  }
}
