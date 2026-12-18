import { TestBed } from '@angular/core/testing';
import { NextActionService } from './next-action.service';
import { SnapshotService } from './snapshot.service';

describe('NextActionService', () => {
  let service: NextActionService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [NextActionService, SnapshotService] });
    service = TestBed.inject(NextActionService);
  });

  it('suggests one fixed-list action with a grounded reason (R18.AC1)', () => {
    const result = service.compute(
      {
        lead_name: 'Sam Draft',
        lead_status: 'Working',
        email: 'sam@example.com',
        company: 'Acme',
        rating: 'Warm',
        enquiry_source: 'Referral',
      },
      [{ activity_type: 'Call', start_date: new Date().toISOString() }],
    );
    expect(result.enoughData).toBeTrue();
    expect(result.actionId).toBe('send_follow_up_email');
    expect(result.reason?.sourceRefs.length).toBeGreaterThan(0);
  });

  it('suggests qualify when many fields are missing', () => {
    const result = service.compute({ lead_name: 'Sam', lead_status: 'New' }, []);
    expect(result.actionId).toBe('qualify_gather_fields');
  });
});

