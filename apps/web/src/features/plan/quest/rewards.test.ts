import { afterEach, describe, expect, it, vi } from 'vitest';
import { celebratedKey, markCelebrated, wasCelebrated } from './rewards';

describe('day complete, once a day', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('remembers the celebrated day', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    expect(celebratedKey('2026-12-12')).toBe('sz-celebrated:2026-12-12');
    expect(wasCelebrated('2026-12-12')).toBe(false);
    markCelebrated('2026-12-12');
    expect(wasCelebrated('2026-12-12')).toBe(true);
    expect(wasCelebrated('2026-12-13')).toBe(false);
  });
  it('does not crash without storage (private mode)', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } });
    expect(() => markCelebrated('2026-12-12')).not.toThrow();
    expect(wasCelebrated('2026-12-12')).toBe(false);
  });
});
