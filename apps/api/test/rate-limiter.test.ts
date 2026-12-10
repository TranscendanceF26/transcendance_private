// Owned by platform. The public API's rate limit: N requests per window per bucket, then 429 until the window resets.
import { describe, expect, it } from 'vitest';
import { publicApiLimit, RateLimiter } from '../src/platform/public-api/rate-limiter';

function limiter(limit = 3, windowMs = 60_000) {
  let t = 1_000_000;
  const l = new RateLimiter(limit, windowMs, () => t);
  return { l, advance: (ms: number) => (t += ms) };
}

describe('RateLimiter', () => {
  it('allows `limit` requests in a window, then refuses', () => {
    const { l } = limiter(3);
    expect([1, 2, 3, 4].map(() => l.hit('key:a').allowed)).toEqual([true, true, true, false]);
  });

  it('counts down what is left and says when the window resets', () => {
    const { l, advance } = limiter(3);
    expect(l.hit('key:a')).toEqual({ allowed: true, limit: 3, remaining: 2, resetS: 60 });
    advance(45_500);
    expect(l.hit('key:a')).toMatchObject({ remaining: 1, resetS: 15 });
  });

  it('starts a new window once the old one is over', () => {
    const { l, advance } = limiter(1);
    expect(l.hit('key:a').allowed).toBe(true);
    expect(l.hit('key:a').allowed).toBe(false);
    advance(60_000);
    expect(l.hit('key:a').allowed).toBe(true);
  });

  it('keeps each bucket apart: one key at its limit does not block another', () => {
    const { l } = limiter(1);
    l.hit('key:a');
    expect(l.hit('key:a').allowed).toBe(false);
    expect(l.hit('key:b').allowed).toBe(true);
  });
});

describe('publicApiLimit', () => {
  it('reads PUBLIC_API_RATE_LIMIT, 60 when unset or not a positive integer', () => {
    expect(publicApiLimit('120')).toBe(120);
    for (const v of [undefined, '', '0', '-5', '2.5', 'lots']) expect(publicApiLimit(v)).toBe(60);
  });
});
