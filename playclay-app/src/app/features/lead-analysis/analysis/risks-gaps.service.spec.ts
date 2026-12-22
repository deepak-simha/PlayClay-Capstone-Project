import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DuplicateCheckService } from './duplicate-check.service';
import { RisksGapsService } from './risks-gaps.service';
import { SnapshotService } from './snapshot.service';

describe('RisksGapsService', () => {
  let service: RisksGapsService;

  beforeEach(() => {
    const snapshot = jasmine.createSpyObj('SnapshotService', ['compute']);
    snapshot.compute.and.returnValue({
      missingFields: [],
      ownerMissing: false,
    });
    const duplicates = jasmine.createSpyObj('DuplicateCheckService', ['check']);
    duplicates.check.and.returnValue(
      of({
        isDuplicateFlag: false,
        possibleDuplicate: false,
        matchedLeadIds: [],
        sourceRefs: [],
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        RisksGapsService,
        { provide: SnapshotService, useValue: snapshot },
        { provide: DuplicateCheckService, useValue: duplicates },
      ],
    });
    service = TestBed.inject(RisksGapsService);
  });

  it('flags stall after 7 UTC calendar days (Q-B4 / R17)', () => {
    const last = new Date();
    last.setUTCDate(last.getUTCDate() - 7);
    let stalled = false;
    service
      .compute(
        { lead_status: 'Working', owner: [{ owner_name: 'Rep' }] },
        [{ _id: 'a1', activity_type: 'Call', start_date: last.toISOString() }],
      )
      .subscribe((result) => {
        stalled = result.risks.some((risk) => risk.id === 'stalled');
      });
    expect(stalled).toBeTrue();
  });
});
