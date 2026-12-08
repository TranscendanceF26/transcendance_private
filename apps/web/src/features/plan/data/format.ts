// Owned by plan. Pure helpers for My data (tested in format.test.ts): the phases' texts, the journey tiles, ranges, numbers.
import type { FatigueSignal, Progress } from '@stepzero/contracts';

/** What each phase is for, its rules and how it ends (docs/product.md §3.4, the prototype's journey). */
export interface PhaseInfo { name: string; sub: string; goal: string; duration: string; rules: [string, string, string?][]; exit: string }
const FAT_LOSS: PhaseInfo = {
  name: 'Fat loss', sub: 'Deficit, step by step', goal: 'Lose fat until you like your body composition, without crash dieting.', duration: "Until you're satisfied",
  rules: [['Weight goes down', 'Change nothing'], ['Weight stable for 72 h', '−200 kcal'], ['Fatigue, constant hunger, strength dropping', 'Climb back to maintenance, then go again']],
  exit: "You're happy with your body composition, or the fatigue signals are too strong.",
};
export const PHASES: Record<string, PhaseInfo> = {
  pre_prep: {
    name: 'Pre-prep', sub: 'Find your maintenance', goal: 'Find the most you can eat without gaining weight, so every later phase starts from the highest point.', duration: '2–4 weeks',
    rules: [['Weight goes down', 'Change nothing'], ['Weight stable for 72 h', '+200 kcal', 'A little more food'], ['Weight goes up', 'Back one step: maintenance found']],
    exit: 'Weight starts to rise. The step before is your optimised maintenance.',
  },
  deficit_down: FAT_LOSS,
  deficit_up: { ...FAT_LOSS, sub: 'Climbing back to maintenance', rules: [['Weight stable', '+200 kcal'], ['Weight goes up', 'Maintenance found: fat loss starts again']] },
  reverse: {
    name: 'Reverse diet', sub: 'Climb back, zero deviation', goal: 'Close the deficit carefully so the fat stays off. The most delicate phase: track precisely.', duration: '3–6 weeks',
    rules: [['Weight goes down', '+200 kcal', 'A little more food'], ['Weight stable', 'Change nothing'], ['After every change', 'Wait 72 h']],
    exit: "Weight no longer trends down: that's Step Zero.",
  },
  step_zero: {
    name: 'Step Zero', sub: 'The body you feel good in', goal: 'Lean, eating at your optimised maintenance. From here you choose: stay, or build.', duration: 'As long as you like',
    rules: [['Weight stable', 'Enjoy it'], ['You want more muscle', 'Start a lean bulk']], exit: 'You decide to build.',
  },
  lean_bulk: {
    name: 'Lean bulk', sub: '+5 % calories', goal: 'Build muscle with the best recovery, accepting a little fat gain.', duration: '4–8 months',
    rules: [['Weight stable or slightly up', 'Change nothing'], ['Weight goes down', '+200 kcal', 'A little more food'], ['Deficit fatigue', '+200 kcal', 'A little more food']],
    exit: 'Fat reaches your personal limit (your usual storage area fills up).',
  },
  reset: {
    name: 'Reset', sub: 'Short cut, then build again', goal: 'Remove the fat gained while bulking, then go back to building.', duration: '4–6 weeks',
    rules: [['Deficit', 'Same rules as fat loss'], ['Then', 'Reverse diet back to maintenance']], exit: 'Back to your preferred body composition.',
  },
};
export const phaseInfo = (phase: string): PhaseInfo => PHASES[phase] ?? { name: phase, sub: '', goal: '', duration: '', rules: [], exit: '' };

/** The button that ends a phase on the user's word, and what happens next. */
export const GOAL_BUTTON: Record<string, { ask: string; done: string }> = {
  deficit_down: { ask: 'I like my body now', done: 'Noted. Tonight the reverse diet starts, to keep the fat off.' },
  deficit_up: { ask: 'I like my body now', done: 'Noted. Tonight the reverse diet starts, to keep the fat off.' },
  reset: { ask: "I'm back to the body I like", done: 'Noted. Tonight the reverse diet starts.' },
  lean_bulk: { ask: "That's enough fat gained", done: 'Noted. Tonight the reset starts: 4–6 weeks to remove it.' },
};

export const FATIGUE: { id: FatigueSignal; label: string }[] = [
  { id: 'food_obsession', label: 'Thinking about food all day' },
  { id: 'fatigue', label: 'Unusual fatigue' },
  { id: 'performance_drop', label: 'Strength dropping' },
  { id: 'poor_sleep', label: 'Sleeping badly' },
];

/** Fat loss climbing back to maintenance is still the fat loss tile. */
const tileOf = (phase: string) => (phase === 'deficit_up' ? 'deficit_down' : phase);

export interface Tile { key: string; phase: string; title: string; sub: string; state: 'past' | 'now' | 'next'; from: string | null; to: string | null }

/**
 * The journey as tiles: the planned path for the user's goal, each tile matched to the phases lived so far (in order).
 * A phase lived off the plan gets its own tile where it happened; a phase lived twice in a row is one tile.
 */
export function journeyTiles(path: Progress['path'], lived: Progress['journey']): Tile[] {
  const tiles: Tile[] = path.map((p, i) => ({ key: `p${i}`, phase: p.phase, title: p.title, sub: p.text, state: 'next', from: null, to: null }));
  let at = -1;
  for (const [i, h] of lived.entries()) {
    const phase = tileOf(h.phase);
    if (at >= 0 && tiles[at]!.phase === phase) { tiles[at]!.to = h.to; continue; }
    const j = tiles.findIndex((t, k) => k > at && t.phase === phase && t.from === null);
    if (j >= 0) at = j;
    else tiles.splice(++at, 0, { key: `l${i}`, phase, title: phaseInfo(phase).name, sub: phaseInfo(phase).sub, state: 'next', from: null, to: null });
    Object.assign(tiles[at]!, { from: h.from, to: h.to });
  }
  for (const t of tiles) if (t.from) t.state = t.to ? 'past' : 'now';
  return tiles;
}

const DAY = 86_400_000;
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
/** "12 days", "3 weeks". */
export function span(days: number) {
  if (days < 14) return `${days} day${days === 1 ? '' : 's'}`;
  return `${Math.round(days / 7)} weeks`;
}

export const RANGES = [
  { value: 14, title: '2 weeks' },
  { value: 30, title: '30 days' },
  { value: 90, title: '3 months' },
  { value: 365, title: '1 year' },
] as const;

export const fmt = (n: number) => n.toLocaleString('en-GB');
/** −1.5 / +0.4 with a real minus sign. */
export const signed = (n: number, unit = '') => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}${unit}`;
/** "Tue 8 Dec" from a date or a datetime. */
export const shortDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** Parses what a user types: "8 500", "8,500" → 8500; "78,4" → 78.4. null if it isn't a number. */
export function parseSteps(s: string): number | null {
  const v = s.replace(/[\s,.]/g, '');
  return /^\d+$/.test(v) && +v <= 100_000 ? +v : null;
}
export function parseKg(s: string): number | null {
  const v = Number(s.trim().replace(',', '.'));
  return s.trim() && Number.isFinite(v) && v >= 30 && v <= 300 ? Math.round(v * 10) / 10 : null;
}

/** A decision's reason without calorie numbers, for users who asked not to see them (eating-disorder answer). */
export const withoutNumbers = (reason: string) =>
  reason
    .replace(/\s*\(carbs [^)]*\)/g, '')
    .replace(/\+200 kcal/g, 'a little more food')
    .replace(/−200 kcal/g, 'a little less food')
    .replace(/ (at|starts at) \d[\d,]* kcal/g, (_, w: string) => (w === 'at' ? '' : ' starts'))
    .replace(/\s*\(?\d[\d,]* kcal\)?/g, '')
    .replace(/\s+([.:,])/g, '$1');
