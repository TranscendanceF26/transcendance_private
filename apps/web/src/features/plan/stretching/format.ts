// Owned by plan. Pure helpers for the stretch room: the body areas, the length bands, the credit line, and what this
// device remembers (classes done, the safety note seen). Nothing here is health data: it stays on the device.
import { STRETCHES, type Stretch, type StretchArea } from './catalog';

export const AREAS: { id: StretchArea; name: string; glyph: string; text: string }[] = [
  { id: 'back', name: 'Back', glyph: '▥', text: 'Lower and upper back, the spine.' },
  { id: 'neck', name: 'Neck & shoulders', glyph: '◠', text: 'Screens, desks, stiff shoulders.' },
  { id: 'hips', name: 'Hips & hamstrings', glyph: '◇', text: 'Sitting all day, tight legs.' },
  { id: 'posture', name: 'Posture', glyph: '▲', text: 'Text neck and the habits behind it.' },
  { id: 'full', name: 'Full body', glyph: '✦', text: 'Morning wake-ups and deep stretches.' },
];
export const areaName = (a: StretchArea) => AREAS.find((x) => x.id === a)!.name;

export type Band = 'quick' | 'mid' | 'long';
export const BANDS: { id: Band; label: string }[] = [
  { id: 'quick', label: 'Under 15 min' }, { id: 'mid', label: '15–40 min' }, { id: 'long', label: '40 min +' },
];
export const bandOf = (minutes: number): Band => (minutes < 15 ? 'quick' : minutes <= 40 ? 'mid' : 'long');

export const inArea = (a: StretchArea, band?: Band) => STRETCHES.filter((s) => s.area === a && (!band || bandOf(s.minutes) === band));

/** Where archive.org's item tile isn't a frame of the class (ywm_068's is a screenshot of a members' web page), one of the
 * frames archive.org took from the video itself. Still unmodified, so still within the licence. */
const FRAME: Record<string, string> = { ywm_068: '476720p.thumbs/476-720p_000594.jpg' };
/** The still shown for a class: archive.org's tile for the item, or a frame of the video picked above. */
export const thumb = (s: Stretch) =>
  FRAME[s.id] ? `https://archive.org/download/${s.ident}/${FRAME[s.id]}` : `https://archive.org/services/img/${s.ident}`;
export const LICENSE_URL = { '4.0': 'https://creativecommons.org/licenses/by-nd/4.0/', '3.0': 'https://creativecommons.org/licenses/by-nd/3.0/' } as const;
/** CC BY-ND: title, creator, licence, source. Shown under every player. */
export const credit = (s: Stretch) => `"${s.original}" by Dr. Melissa West (Yoga with Melissa), CC BY-ND ${s.license}, unmodified.`;
export const sourceUrl = (s: Stretch) => `https://archive.org/details/${s.ident}`;

// What the device remembers. Never sent anywhere: stretching isn't part of the plan's numbers.
const DONE = 'sz-stretch-done', SAFETY = 'sz-stretch-safety';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode: forget it */ } };
export const loadDone = (): Set<string> => new Set((read(DONE) ?? '').split(',').filter(Boolean));
export const saveDone = (s: ReadonlySet<string>) => write(DONE, [...s].join(','));
export const safetySeen = () => read(SAFETY) === '1';
export const markSafetySeen = () => write(SAFETY, '1');

/** An area from the URL (?area=back), or null for the area picker. */
export const parseArea = (v: string | null): StretchArea | null => (AREAS.some((a) => a.id === v) ? (v as StretchArea) : null);
/** The picture on an area's card: a still picked by hand (someone stretching, no talking head or banner), else the first class. */
const COVER: Partial<Record<StretchArea, string>> = { back: 'ywm_059', hips: 'ywm_060', posture: 'ywm_078', full: 'ywm_005' };
export const coverOf = (a: StretchArea) => thumb(inArea(a).find((s) => s.id === COVER[a]) ?? inArea(a)[0]!);

export { STRETCHES };
