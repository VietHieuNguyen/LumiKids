import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { turnstileGuard } from './turnstile.guard.js';

describe('Turnstile on email requests', () => {
  const Guard = turnstileGuard('register');
  const guard = new Guard({ origins: ['https://example.org'] });
  const verify = (token?: string) => guard.canActivate({
    switchToHttp: () => ({ getRequest: () => ({ get: () => token }) }),
  } as unknown as ExecutionContext);
  const siteverify = vi.fn();
  beforeEach(() => {
    vi.stubEnv('TURNSTILE_SITE_KEY', 'public');
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-only');
    vi.stubGlobal('fetch', siteverify.mockReset());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('allows opt-out only when both keys are absent', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
    await expect(verify()).rejects.toThrow(ServiceUnavailableException);
    vi.stubEnv('TURNSTILE_SITE_KEY', '');
    await expect(verify()).resolves.toBe(true);
    expect(siteverify).not.toHaveBeenCalled();
  });

  it('rejects missing or oversized tokens locally', async () => {
    await expect(verify()).rejects.toThrow(ForbiddenException);
    await expect(verify('x'.repeat(2049))).rejects.toThrow(ForbiddenException);
    expect(siteverify).not.toHaveBeenCalled();
  });

  it('requires a valid response bound to this action and host', async () => {
    const valid = { success: true, action: 'register', hostname: 'example.org' };
    for (const change of [{ action: 'resend' }, { hostname: 'other.example.org' }, { success: false }]) {
      siteverify.mockResolvedValueOnce(Response.json({ ...valid, ...change }));
      await expect(verify('token')).rejects.toThrow(ForbiddenException);
    }
    siteverify.mockResolvedValueOnce(Response.json(valid));
    await expect(verify('fresh')).resolves.toBe(true);
  });

  it('fails closed during an outage', async () => {
    siteverify.mockRejectedValueOnce(new Error());
    await expect(verify('token')).rejects.toThrow(ServiceUnavailableException);
  });
});
