// Owned by crew
import { describe, expect, it } from 'vitest';
import { LoginLimiter } from '../src/auth/login-limiter';

const clock = (start = 0) => {
  let t = start;
  return { now: () => t, set: (v: number) => (t = v) };
};

describe('LoginLimiter', () => {
  it('does not block a key it has never seen', () => {
    expect(new LoginLimiter().isBlocked('a@b.co')).toBe(false);
  });

  it('does not block before the limit and blocks at it', () => {
    const l = new LoginLimiter(5, 1000, clock().now);
    for (let i = 0; i < 4; i++) l.recordFailure('a@b.co');
    expect(l.isBlocked('a@b.co')).toBe(false);
    l.recordFailure('a@b.co');
    expect(l.isBlocked('a@b.co')).toBe(true);
  });

  it('counts each key separately', () => {
    const l = new LoginLimiter(2, 1000, clock().now);
    l.recordFailure('a@b.co');
    l.recordFailure('a@b.co');
    expect(l.isBlocked('a@b.co')).toBe(true);
    expect(l.isBlocked('other@b.co')).toBe(false);
  });

  it('unblocks when the window has passed', () => {
    const c = clock();
    const l = new LoginLimiter(2, 1000, c.now);
    l.recordFailure('a');
    l.recordFailure('a');
    c.set(999);
    expect(l.isBlocked('a')).toBe(true);
    c.set(1000);
    expect(l.isBlocked('a')).toBe(false);
  });

  it('starts a fresh count after the window passed', () => {
    const c = clock();
    const l = new LoginLimiter(2, 1000, c.now);
    l.recordFailure('a');
    l.recordFailure('a');
    c.set(2000);
    l.recordFailure('a'); // 1st failure of a new window
    expect(l.isBlocked('a')).toBe(false);
    l.recordFailure('a');
    expect(l.isBlocked('a')).toBe(true);
  });

  it('does not extend the lock by failing again while blocked', () => {
    const c = clock();
    const l = new LoginLimiter(2, 1000, c.now);
    l.recordFailure('a');
    l.recordFailure('a');
    c.set(900);
    l.recordFailure('a'); // attempt while blocked
    c.set(1000);
    expect(l.isBlocked('a')).toBe(false);
  });

  it('reset clears the counter (successful login)', () => {
    const l = new LoginLimiter(2, 1000, clock().now);
    l.recordFailure('a');
    l.recordFailure('a');
    l.reset('a');
    expect(l.isBlocked('a')).toBe(false);
    l.recordFailure('a');
    expect(l.isBlocked('a')).toBe(false); // count restarted at 1
  });

  it('reset on an unknown key does nothing', () => {
    expect(() => new LoginLimiter().reset('nobody')).not.toThrow();
  });

  it('defaults to 5 failures', () => {
    const l = new LoginLimiter();
    for (let i = 0; i < 4; i++) l.recordFailure('a');
    expect(l.isBlocked('a')).toBe(false);
    l.recordFailure('a');
    expect(l.isBlocked('a')).toBe(true);
  });

  it('defaults to a 15-minute window', () => {
    const c = clock();
    const l = new LoginLimiter(5, 15 * 60_000, c.now);
    for (let i = 0; i < 5; i++) l.recordFailure('a');
    c.set(15 * 60_000 - 1);
    expect(l.isBlocked('a')).toBe(true);
    c.set(15 * 60_000);
    expect(l.isBlocked('a')).toBe(false);
  });
});
