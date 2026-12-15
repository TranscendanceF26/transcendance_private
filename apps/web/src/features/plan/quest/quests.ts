// Owned by plan. Pure helpers of Quest Mode's My data (tested in quests.test.ts): today's quests from the plan's answers,
// the "Today's plan" strip, the route to Disneyland and the hero words. The engine owns every number; nothing here invents one.
import type { MealsWeek, Progress, TrainingWeek } from '@stepzero/contracts';
import { fmt, shortDate } from '../data/format';
import { PHASE_WORLD, WORLDS, currentWorld, worldOf, type WorldId } from './worlds';

export type QuestKind = 'weight' | 'steps' | 'breakfast' | 'lunch' | 'dinner' | 'training';
export interface Quest {
  kind: QuestKind; title: string; text: string;
  /** Logged, cooked, done or rest day: counts for the day and for the points. */
  done: boolean;
  /** The pill's word. */
  state: 'Done' | 'Rest day' | 'Not logged' | 'Not cooked' | 'Skipped';
  /** A link to where the quest is logged (meals, training); weight and steps are logged on the row. */
  href?: string; cta?: string;
}

export type MealDay = MealsWeek['days'][number] | null | undefined;
export type TrainingDay = TrainingWeek['days'][number] | null | undefined;
type Day = Progress['days'][number];

const SLOT: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };

/** Today's quests, in the panel's order. Rows the day does not have (no meal planned, no plan yet) are left out. */
export function questsOf(today: string, p: Progress | null | undefined, meals: MealDay, training: TrainingDay): Quest[] {
  const d: Day | undefined = p?.days.find((x) => x.date === today);
  const out: Quest[] = [];
  const weighed = d ? d.weightKg !== null : false;
  out.push({ kind: 'weight', title: 'Morning weight', done: weighed, state: weighed ? 'Done' : 'Not logged',
    text: weighed ? `${d!.weightKg} kg logged today.` : 'Enter your weigh-in manually.' });
  const stepped = d ? d.steps !== null : false;
  out.push({ kind: 'steps', title: 'Daily steps', done: stepped, state: stepped ? 'Done' : 'Not logged',
    text: stepped ? `${fmt(d!.steps!)} of ${fmt(d!.stepTarget)} target steps logged.` : 'Enter your step count manually.' });
  for (const m of meals?.meals ?? []) {
    out.push({ kind: m.slot, title: SLOT[m.slot] ?? m.slot, text: m.name, done: m.eaten === true,
      state: m.eaten ? 'Done' : m.eaten === false ? 'Skipped' : 'Not cooked', href: `/meals/${today}/${m.slot}`, cta: 'View recipe' });
  }
  if (training) {
    const rest = training.rest && training.status !== 'done';
    out.push({ kind: 'training', title: 'Training', text: rest ? 'Rest and recover' : training.name,
      done: rest || training.status === 'done', state: rest ? 'Rest day' : training.status === 'done' ? 'Done' : training.status === 'missed' ? 'Skipped' : 'Not logged',
      href: training.type ? `/trainings/${today}/${training.type}` : `/trainings`, cta: 'Open training' });
  }
  return out;
}

export const doneCount = (q: Quest[]) => ({ done: q.filter((x) => x.done).length, of: q.length });
/** "3 / 5 DONE" for the pill; also the live region's text. */
export const progressText = (q: Quest[]) => { const c = doneCount(q); return `${c.done} / ${c.of} DONE`; };

export interface PlanStrip { kcal: string; steps: string; session: string; note: string | null }
/** "Today's plan": the engine's targets (one program for everyone, v6: calories always shown) and, when its latest decision is from today, its reason (the "rescheduled" text). */
export function planStrip(today: string, p: Progress, training: TrainingDay): PlanStrip {
  const d = p.days.find((x) => x.date === today);
  const dec = p.decisions.find((x) => x.at.slice(0, 10) === today);
  return {
    kcal: `${fmt(p.kpis.targets.kcal)} kcal`,
    steps: `${fmt(d?.stepTarget ?? p.kpis.weeklyStepTarget / 7)} steps`,
    session: !training ? 'Your plan starts Monday' : training.rest ? 'Rest day' : training.name,
    note: dec ? dec.reason : null,
  };
}

/** The date line above "Today's quests": "SATURDAY 12 DEC". */
export const dateKicker = (today: string) => new Date(`${today}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase();

// ---------- the route to Disneyland ----------

export interface RouteTile {
  key: string; world: WorldId; title: string; text: string;
  state: 'done' | 'current' | 'next' | 'final';
  from: string | null; to: string | null;
  /** Lean Bulk and Reset repeat for a muscle goal: "↺ repeats" caption. */
  repeats: boolean;
}

/**
 * The route: the user's planned path, one tile per world (Lean Bulk and Reset once, marked "repeats"), matched to the
 * phases lived (journey, in order); a phase lived off the plan gets its own tile where it happened; then Disneyland.
 * Tapping a tile never changes anything: this is read-only.
 */
export function routeTiles(path: Progress['path'], journey: Progress['journey']): RouteTile[] {
  const tiles: RouteTile[] = [];
  for (const p of path) {
    const world = worldOf(p.phase);
    const seen = tiles.find((t) => t.world === world);
    if (seen) { seen.repeats = true; continue; }
    tiles.push({ key: world, world, title: WORLDS[world].n, text: p.text, state: 'next', from: null, to: null, repeats: false });
  }
  let at = -1;
  const disney = { from: null as string | null, to: null as string | null, lived: false };
  for (const [k, h] of journey.entries()) {
    const world = currentWorld(h.phase, journey.slice(0, k));
    if (world === 'disney') { disney.from ??= h.from; disney.to = h.to; disney.lived = true; continue; } // the reverse diet after a reset: Disneyland, the last tile
    let j = tiles.findIndex((t, k) => k > at && t.world === world);
    if (j < 0) j = tiles.findIndex((t) => t.world === world); // a cycle: back to an earlier tile
    if (j < 0) { tiles.splice(++at, 0, { key: `${world}-${h.from}`, world, title: WORLDS[world].n, text: WORLDS[world].tag, state: 'next', from: null, to: null, repeats: false }); j = at; }
    else at = Math.max(at, j);
    const t = tiles[j]!;
    t.from ??= h.from; t.to = h.to;
  }
  for (const t of tiles) if (t.from) t.state = t.to ? 'done' : 'current';
  tiles.push({ key: 'disney', world: 'disney', title: 'Disneyland', text: 'The finish line for your physique journey: reached when a reset brings you back to the body you like.',
    state: disney.lived ? (disney.to ? 'done' : 'current') : 'final', from: disney.from, to: disney.to, repeats: false });
  return tiles;
}

/** The tile's small line: "Current world · W.3", "Completed", "Locked", "Final destination". */
export function tileSub(t: RouteTile, week: number | null): string {
  if (t.state === 'current') return `Current world${week ? ` · W.${week}` : ''}`;
  if (t.state === 'done') return 'Completed';
  if (t.state === 'final') return 'Final destination';
  return 'Locked';
}

/** The preview card's date line for a lived world. */
export const livedLine = (t: RouteTile, today: string) => (t.from ? `${shortDate(t.from)} to ${t.to ? shortDate(t.to) : 'today'}` : null);

// ---------- the hero ----------

export interface Hero { world: WorldId; kicker: string; title: string; tag: string; strong: boolean }

/**
 * "WORLD 02 / 04 · WEEK 3": the open phase's index in the user's own path (deficit_up counts as the fat-loss tile),
 * over the path's length; "· CYCLE 2" when the phase was lived before (lean bulk ↔ reset). Disneyland is never counted.
 * The sprite is the strong one from the second lean bulk on.
 */
export function heroOf(p: Pick<Progress, 'path' | 'journey' | 'now'>): Hero {
  const now = p.now;
  const world = currentWorld(now?.phase, p.journey);
  const W = WORLDS[world];
  if (!now) return { world, kicker: 'YOUR PLAN', title: W.title, tag: W.tag, strong: false };
  const worlds = [...new Set(p.path.map((x) => worldOf(x.phase)))];
  const i = worlds.indexOf(world), n = worlds.length;
  const cycles = p.journey.filter((h) => worldOf(h.phase) === world).length;
  const two = (x: number) => String(x).padStart(2, '0');
  if (world === 'disney') return { world, kicker: `THE FINAL DESTINATION · WEEK ${now.week}`, title: W.title, tag: W.tag, strong: p.journey.filter((h) => h.phase === 'lean_bulk').length >= 2 };
  const kicker = [i >= 0 ? `WORLD ${two(i + 1)} / ${two(n)}` : W.title, cycles > 1 ? `CYCLE ${cycles}` : null, `WEEK ${now.week}`].filter(Boolean).join(' · ');
  const climbingBack = now.phase === 'deficit_up';
  return { world, kicker, title: W.title, tag: climbingBack ? 'Climbing back. Same mountain, fresh legs.' : W.tag,
    strong: p.journey.filter((h) => h.phase === 'lean_bulk').length >= 2 };
}

export { PHASE_WORLD };
