// Owned by plan. The stretch room's helpers and the catalog's own rules.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STRETCHES } from './catalog';
import { AREAS, bandOf, coverOf, credit, inArea, LICENSE_URL, loadDone, parseArea, saveDone, sourceUrl, thumb } from './format';

describe('catalog', () => {
  it('has unique ids, a known area and licence, and an archive.org video for every class', () => {
    expect(new Set(STRETCHES.map((s) => s.id)).size).toBe(STRETCHES.length);
    for (const s of STRETCHES) {
      expect(AREAS.map((a) => a.id)).toContain(s.area);
      expect(LICENSE_URL[s.license]).toBeDefined();
      expect(s.video).toMatch(/^https:\/\/archive\.org\/download\/.+\.mp4$/);
      expect(s.minutes).toBeGreaterThan(0);
    }
  });
  it('gives every area at least one class', () => {
    for (const a of AREAS) expect(inArea(a.id).length).toBeGreaterThan(0);
  });
});

describe('lengths', () => {
  it('puts a class in one band by its minutes', () => {
    expect([bandOf(3), bandOf(14), bandOf(15), bandOf(40), bandOf(41)]).toEqual(['quick', 'quick', 'mid', 'mid', 'long']);
  });
  it('filters an area by band, and the bands together give the whole area', () => {
    const all = inArea('back');
    const parts = (['quick', 'mid', 'long'] as const).flatMap((b) => inArea('back', b));
    expect(parts).toHaveLength(all.length);
    expect(inArea('back', 'quick').every((s) => s.minutes < 15)).toBe(true);
  });
});

describe('the area in the URL', () => {
  it('accepts a known area and refuses anything else', () => {
    expect(parseArea('hips')).toBe('hips');
    expect(parseArea('legs')).toBeNull();
    expect(parseArea(null)).toBeNull();
  });
});

describe('pictures and credit', () => {
  it("uses archive.org's tile, or a frame of the video where the tile isn't the class", () => {
    const a = STRETCHES.find((s) => s.id !== 'ywm_068')!;
    expect(thumb(a)).toBe(`https://archive.org/services/img/${a.ident}`);
    const b = STRETCHES.find((s) => s.id === 'ywm_068')!;
    expect(thumb(b)).toBe('https://archive.org/download/476720p/476720p.thumbs/476-720p_000594.jpg');
  });
  it('covers each area with one of its own classes', () => {
    for (const a of AREAS) expect(inArea(a.id).map(thumb)).toContain(coverOf(a.id));
  });
  it('credits the title, the author, the licence and the source', () => {
    const s = STRETCHES[0]!;
    expect(credit(s)).toContain(s.original);
    expect(credit(s)).toContain('Dr. Melissa West');
    expect(credit(s)).toContain(`CC BY-ND ${s.license}`);
    expect(sourceUrl(s)).toBe(`https://archive.org/details/${s.ident}`);
  });
});

describe('classes done, on this device', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  });
  it('starts empty and keeps what was saved', () => {
    expect(loadDone().size).toBe(0);
    saveDone(new Set(['ywm_059', 'ywm_060']));
    expect([...loadDone()].sort()).toEqual(['ywm_059', 'ywm_060']);
  });
  it('forgets quietly when storage is blocked (private mode)', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(() => saveDone(new Set(['ywm_059']))).not.toThrow();
    expect(loadDone().size).toBe(0);
  });
});
