import { HttpErrorResponse } from '@angular/common/http';
import { PlayClayErrorMapper } from './playclay-error.mapper';

describe('PlayClayErrorMapper', () => {
  it('assertSuccess passes statusCode 1000', () => {
    const envelope = { statusCode: 1000, statusDescription: 'OK', records: [] };
    expect(PlayClayErrorMapper.assertSuccess(envelope)).toEqual(envelope);
  });

  it('assertSuccess throws with statusDescription when not 1000', () => {
    expect(() =>
      PlayClayErrorMapper.assertSuccess({
        statusCode: 2001,
        statusDescription: 'Invalid credentials',
        records: [],
      }),
    ).toThrowError('Invalid credentials');
  });

  it('fromHttp prefers statusDescription in JSON body', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: { statusCode: 2001, statusDescription: 'Leads could not be loaded' },
    });
    const mapped = PlayClayErrorMapper.fromHttp(err);
    expect(mapped.message).toBe('Leads could not be loaded');
  });

  it('fromHttp uses generic message when status is 0', () => {
    const err = new HttpErrorResponse({ status: 0, error: null });
    const mapped = PlayClayErrorMapper.fromHttp(err);
    expect(mapped.message).toContain('Unable to reach');
  });

  it('fromHttp maps TimeoutError to the unreachable message (DEF-004)', () => {
    const err = new Error('Timeout has occurred');
    err.name = 'TimeoutError';
    const mapped = PlayClayErrorMapper.fromHttp(err);
    expect(mapped.message).toBe('Unable to reach the service');
  });
});
