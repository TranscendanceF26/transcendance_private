// Owned by platform. /api/v1's guard: a valid key (Bearer or X-API-Key), the rate limit headers, 401 and 429.
import type { ExecutionContext, HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ApiKeyGuard, readApiKey, type ApiRequest } from '../src/platform/public-api/api-key.guard';
import type { ApiKeys } from '../src/platform/public-api/api-keys.service';
import { RateLimiter } from '../src/platform/public-api/rate-limiter';

const user = { id: 'u1', displayName: 'Alex', avatarUrl: null, locale: 'en' as const };
const keys = { verify: async (k: string) => (k === 'sz_good' ? { keyId: 'k1', user } : null) } as unknown as ApiKeys;

function call(guard: ApiKeyGuard, headers: Record<string, string>) {
  const req = { headers, ip: '203.0.113.7' } as unknown as ApiRequest;
  const res = { headers: {} as Record<string, string>, setHeader(k: string, v: string) { this.headers[k] = v; } };
  const ctx = { switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) } as unknown as ExecutionContext;
  return { req, res, run: () => guard.canActivate(ctx) };
}

/** The HTTP status the guard answers: 200 when it lets the call through. */
const status = (p: Promise<boolean>) => p.then(() => 200, (e: HttpException) => e.getStatus());

describe('readApiKey', () => {
  it('reads Authorization: Bearer and X-API-Key, X-API-Key first', () => {
    expect(readApiKey({ authorization: 'Bearer sz_abc' })).toBe('sz_abc');
    expect(readApiKey({ authorization: 'bearer   sz_abc' })).toBe('sz_abc');
    expect(readApiKey({ 'x-api-key': ' sz_x ' })).toBe('sz_x');
    expect(readApiKey({ 'x-api-key': 'sz_x', authorization: 'Bearer sz_y' })).toBe('sz_x');
  });

  it('reads nothing from other schemes or a missing header', () => {
    expect(readApiKey({})).toBeNull();
    expect(readApiKey({ authorization: 'Basic dXNlcjpwYXNz' })).toBeNull();
    expect(readApiKey({ authorization: 'Bearer' })).toBeNull();
  });
});

describe('ApiKeyGuard', () => {
  it("lets a valid key through as its owner, with the rate limit headers", async () => {
    const c = call(new ApiKeyGuard(keys, new RateLimiter(60, 60_000)), { authorization: 'Bearer sz_good' });
    await expect(c.run()).resolves.toBe(true);
    expect(c.req.user).toEqual(user);
    expect(c.req.apiKeyId).toBe('k1');
    expect(c.res.headers).toMatchObject({ 'RateLimit-Limit': '60', 'RateLimit-Remaining': '59' });
  });

  it('answers 401 with WWW-Authenticate without a key or with a wrong one', async () => {
    const guard = new ApiKeyGuard(keys, new RateLimiter(60, 60_000));
    for (const headers of [{}, { authorization: 'Bearer sz_wrong' }]) {
      const c = call(guard, headers);
      expect(await status(c.run())).toBe(401);
      expect(c.res.headers['WWW-Authenticate']).toBe('Bearer realm="stepzero"');
      expect(c.req.user).toBeUndefined();
    }
  });

  it('answers 429 with Retry-After once a key is over its limit', async () => {
    const guard = new ApiKeyGuard(keys, new RateLimiter(2, 60_000));
    await call(guard, { 'x-api-key': 'sz_good' }).run();
    await call(guard, { 'x-api-key': 'sz_good' }).run();
    const c = call(guard, { 'x-api-key': 'sz_good' });
    expect(await status(c.run())).toBe(429);
    expect(Number(c.res.headers['Retry-After'])).toBeGreaterThan(0);
    expect(c.res.headers['RateLimit-Remaining']).toBe('0');
  });

  it('limits failed attempts by address, so guessing keys is slowed too', async () => {
    const guard = new ApiKeyGuard(keys, new RateLimiter(1, 60_000));
    expect(await status(call(guard, { authorization: 'Bearer sz_wrong1' }).run())).toBe(401);
    expect(await status(call(guard, { authorization: 'Bearer sz_wrong2' }).run())).toBe(429);
  });
});
