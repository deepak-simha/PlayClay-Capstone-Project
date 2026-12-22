import { afterEach, describe, expect, it, vi } from 'vitest';

function hangingFetch(): typeof fetch {
  return vi.fn((_url: string, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        reject(signal.reason ?? new Error('aborted'));
        return;
      }
      signal.addEventListener('abort', () => {
        reject(signal.reason ?? new Error('aborted'));
      });
    });
  }) as unknown as typeof fetch;
}

describe('PlayClay proxy timeout (DEF-004)', () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it('aborts a hung PlayClay GET and returns unreachable', async () => {
    vi.stubEnv('PLAYCLAY_TIMEOUT_MS', '40');
    const { proxyPlayClayGet } = await import('../src/playclay/proxy-client.js');
    const { PlayClayApiError } = await import('../src/playclay/types.js');

    await expect(
      proxyPlayClayGet('https://example.test/leads', { orgId: 'org-1' }, 'token', hangingFetch()),
    ).rejects.toEqual(
      expect.objectContaining({
        name: 'PlayClayApiError',
        message: 'PlayClay API is unreachable',
      }),
    );
    expect(PlayClayApiError).toBeDefined();
  });
});
