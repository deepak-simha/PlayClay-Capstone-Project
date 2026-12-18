import {
  displayOrBlank,
  leadDisplayName,
  leadEnquirySource,
  leadOwnerDisplay,
  leadRouteId,
} from './lead.model';

describe('lead.model helpers', () => {
  it('leadRouteId prefers _id', () => {
    expect(leadRouteId({ _id: 'abc', leadId: 'other' })).toBe('abc');
  });

  it('leadDisplayName falls back to first+last', () => {
    expect(leadDisplayName({ first_name: 'Sam', last_name: 'Draft' })).toBe('Sam Draft');
    expect(leadDisplayName({ lead_name: 'Sam Draft' })).toBe('Sam Draft');
  });

  it('leadEnquirySource prefers enquiry_source', () => {
    expect(
      leadEnquirySource({ enquiry_source: 'Email', lead_source: 'Web' }),
    ).toBe('Email');
    expect(leadEnquirySource({ lead_source: 'Web' })).toBe('Web');
  });

  it('leadOwnerDisplay uses owner[].owner_name', () => {
    expect(
      leadOwnerDisplay({ owner: [{ owner_name: 'vineeth bejugam' }] }),
    ).toBe('vineeth bejugam');
  });

  it('displayOrBlank never invents values', () => {
    expect(displayOrBlank('')).toBe('');
    expect(displayOrBlank(null)).toBe('');
    expect(displayOrBlank(undefined)).toBe('');
    expect(displayOrBlank('  x  ')).toBe('x');
  });
});
