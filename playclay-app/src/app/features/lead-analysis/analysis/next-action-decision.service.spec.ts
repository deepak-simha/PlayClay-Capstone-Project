import { TestBed } from '@angular/core/testing';
import { NextActionDecisionService } from './next-action-decision.service';

describe('NextActionDecisionService', () => {
  let service: NextActionDecisionService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(NextActionDecisionService);
  });

  afterEach(() => localStorage.clear());

  it('records accept without storing userName (Q-B2 / R19.AC1 / NFR3)', () => {
    const recorded = service.record('L1', 'accept', 'schedule_first_call');
    const raw = localStorage.getItem('playclay:next-action-decision:L1');
    const stored = JSON.parse(raw ?? '{}') as Record<string, unknown>;

    expect(recorded.decision).toBe('accept');
    expect(Object.keys(stored).sort()).toEqual([
      'decidedAt',
      'decision',
      'leadId',
      'suggestedActionId',
    ]);
    expect(stored['userName']).toBeUndefined();
    expect(raw).not.toContain('userName');
  });

  it('reads a prior record that still contains userName without returning that field', () => {
    localStorage.setItem(
      'playclay:next-action-decision:L1',
      JSON.stringify({
        leadId: 'L1',
        decision: 'dismiss',
        suggestedActionId: 'schedule_first_call',
        decidedAt: '2026-12-22T10:00:00.000Z',
        userName: 'rep.jane',
      }),
    );

    expect(service.get('L1')).toEqual({
      leadId: 'L1',
      decision: 'dismiss',
      suggestedActionId: 'schedule_first_call',
      decidedAt: '2026-12-22T10:00:00.000Z',
    });
  });
});
