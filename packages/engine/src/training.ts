// Owned by plan. Volume, double progression and the no-excuse progression (§3.5, §3.6).
import { RULES } from './rules';

export type Priority = 'maintenance' | 'moderate' | 'priority';

/** Weekly sets for a muscle: start at the low end of its range (§3.5). */
export function weeklySets(priority: Priority, weeksIn = 0): number {
  const [lo, hi] = RULES.volumeSetsPerWeek[priority];
  return Math.min(hi, lo + weeksIn); // DEFAULT: +1 set a week up to the top of the range
}

/** At most 3 muscles can be "priority" (recovery). */
export function checkPriorities(muscles: string[]): string | null {
  return muscles.length > RULES.maxPriorityMuscles ? `Pick at most ${RULES.maxPriorityMuscles} priority muscles: recovery can't keep up with more.` : null;
}

export interface SetResult { reps: number; loadKg: number; rir: number | null; done: boolean }
export interface Prescription { exerciseId: string; body: 'upper' | 'lower'; sets: number; repsMin: number; repsMax: number; loadKg: number }
export interface NextSession { loadKg: number; repsTarget: number; change: 'load_up' | 'same_load' | 'more_reps'; reason: string }

/**
 * Double progression: when every set reaches the top of the rep range at ≤ 2 RIR, add 2.5 kg (upper) or 5 kg (lower)
 * and go back to the bottom of the range. A missed session doesn't progress.
 */
export function nextSession(p: Prescription, sets: SetResult[] | null): NextSession {
  if (!sets || sets.filter((s) => s.done).length === 0)
    return { loadKg: p.loadKg, repsTarget: p.repsMin, change: 'same_load', reason: 'Session missed: same plan next time.' };
  const done = sets.filter((s) => s.done);
  const allTop = done.length >= p.sets && done.every((s) => s.reps >= p.repsMax && s.loadKg >= p.loadKg && (s.rir === null || s.rir <= RULES.topRir));
  if (allTop) {
    const inc = RULES.progressionKg[p.body];
    return { loadKg: p.loadKg + inc, repsTarget: p.repsMin, change: 'load_up', reason: `All sets at ${p.repsMax} reps: +${inc} kg, back to ${p.repsMin} reps.` };
  }
  const under = done.some((s) => s.reps < p.repsMin);
  return under
    ? { loadKg: p.loadKg, repsTarget: p.repsMin, change: 'same_load', reason: `Some sets under ${p.repsMin} reps: same load, aim for ${p.repsMin}.` }
    : { loadKg: p.loadKg, repsTarget: Math.min(p.repsMax, Math.min(...done.map((s) => s.reps)) + 1), change: 'more_reps', reason: 'Same load: aim for one more rep on each set.' };
}

/** No-excuse (time-based): +5 s of work when the user says it was easy, or move to the harder variant once at the cap. */
export function nextInterval(workS: number, easy: boolean, maxWorkS = 60): { workS: number; harderVariant: boolean } {
  if (!easy) return { workS, harderVariant: false };
  if (workS + RULES.noExcuseStepS > maxWorkS) return { workS: Math.max(20, workS - 15), harderVariant: true }; // DEFAULT: harder variant restarts 15 s shorter
  return { workS: workS + RULES.noExcuseStepS, harderVariant: false };
}

/** Rest between sets (guide): isolation 1:30–2:00, compound 3–5 min. Returns [min, max] seconds. */
export function restSeconds(kind: 'isolation' | 'compound'): readonly [number, number] {
  return RULES.restS[kind];
}

// ---------- Adapting a session to the user (onboarding answers) ----------

/** An exercise as the catalog knows it. */
export interface CatalogExercise { id: string; name: string; muscle: string | null; compound: boolean; home: boolean; areas: string[] }
/** One exercise of a session. Gym: sets × reps with rest. No-excuse: workS on, restS off, every round. */
export interface SessionItem { exercise: CatalogExercise; sets: number | null; restS: number; workS: number | null; /** The caller's reference (kept through swaps). */ key?: number }
export interface Session { type: 'gym' | 'no_excuse'; rounds: number | null; items: SessionItem[] }
export interface Adapting { pain: string[]; priorities: string[]; sessionMin: number }

/** The pain answer → the body area exercises are tagged with. */
export const PAIN_AREA: Record<string, string> = { knee: 'knee', back: 'lower_back', shoulder: 'shoulder', wrist: 'wrist', neck: 'neck', hip: 'hip' };
/** The priority answer → the catalog's muscle names. */
const PRIORITY_MUSCLE: Record<string, RegExp> = {
  chest: /chest|pec/i, back: /back|lat/i, shoulders: /shoulder|delt/i, arms: /biceps|triceps/i, glutes: /glute/i,
  quads: /quad/i, hams: /hamstring/i, calves: /calves|calf/i, abs: /abs/i,
};
const WORK_PER_SET_S = 40; // DEFAULT: time under load for one set
const WARM_UP_MIN = 5; // DEFAULT
const ROUND_REST_S = 90; // DEFAULT: between no-excuse rounds (the prototype's)
const MAX_SETS = 5; // DEFAULT: an extra priority set never makes more than 5

/** Minutes a session takes: warm-up, then sets and rests (gym) or rounds (no-excuse). */
export function sessionMinutes(s: Session): number {
  if (s.type === 'no_excuse') {
    const round = s.items.reduce((t, i) => t + (i.workS ?? 30) + i.restS, 0), r = s.rounds ?? 4;
    return Math.round((r * round + (r - 1) * ROUND_REST_S) / 60) + WARM_UP_MIN;
  }
  return Math.round(s.items.reduce((t, i) => t + (i.sets ?? 3) * (WORK_PER_SET_S + i.restS), 0) / 60) + WARM_UP_MIN;
}

const group = (m: string | null) => (m ?? '').toLowerCase().split(/[ ,]/)[0] ?? '';
const prioritized = (e: CatalogExercise, priorities: string[]) => priorities.some((p) => PRIORITY_MUSCLE[p]?.test(e.muscle ?? ''));

/**
 * Fits a template to the user: (1) an exercise that loads a painful area is swapped for one of the same muscle (same
 * place: gym or home) that doesn't, or removed if there is none; (2) priority muscles get one more set (gym); (3) the
 * session is cut to the minutes chosen: isolation exercises go first, from the end, then sets (gym), or rounds (no-excuse).
 */
export function adaptSession(s: Session, catalog: CatalogExercise[], a: Adapting): { session: Session; changes: string[] } {
  const avoid = new Set(a.pain.map((p) => PAIN_AREA[p]).filter(Boolean) as string[]);
  const hurts = (e: CatalogExercise) => e.areas.some((x) => avoid.has(x));
  const changes: string[] = [];
  let items: SessionItem[] = [];
  for (const i of s.items) {
    if (!hurts(i.exercise)) { items.push(i); continue; }
    const used = new Set([...s.items, ...items].map((x) => x.exercise.id));
    const alt = catalog.find((e) => !used.has(e.id) && !hurts(e) && e.home === i.exercise.home
      && (i.exercise.muscle === null ? e.muscle === null : group(e.muscle) === group(i.exercise.muscle)));
    if (alt) { items.push({ ...i, exercise: alt }); changes.push(`${alt.name} replaces ${i.exercise.name} (easier on your ${i.exercise.areas.filter((x) => avoid.has(x)).join(' and ').replace('_', ' ')}).`); }
    else changes.push(`${i.exercise.name} removed: it loads a painful area.`);
  }
  if (s.type === 'gym')
    items = items.map((i) => {
      if (i.sets === null || !prioritized(i.exercise, a.priorities) || i.sets >= MAX_SETS) return i;
      changes.push(`${i.exercise.name}: one more set (priority muscle).`);
      return { ...i, sets: i.sets + 1 };
    });
  let out: Session = { ...s, items };
  const cut = () => {
    if (out.type === 'no_excuse') {
      if ((out.rounds ?? 4) <= 2) return false;
      out = { ...out, rounds: (out.rounds ?? 4) - 1 };
      return true;
    }
    // The last isolation exercise that isn't a priority, then any isolation, then a set off the longest exercise.
    const k = [...out.items.keys()].reverse().find((j) => !out.items[j]!.exercise.compound && !prioritized(out.items[j]!.exercise, a.priorities))
      ?? [...out.items.keys()].reverse().find((j) => !out.items[j]!.exercise.compound);
    if (k !== undefined && out.items.length > 3) { changes.push(`${out.items[k]!.exercise.name} left out to fit ${a.sessionMin} minutes.`); out = { ...out, items: out.items.filter((_, j) => j !== k) }; return true; }
    const big = out.items.reduce((b, i, j) => ((i.sets ?? 0) > (out.items[b]!.sets ?? 0) ? j : b), 0);
    if ((out.items[big]?.sets ?? 0) <= 2) return false;
    out = { ...out, items: out.items.map((i, j) => (j === big ? { ...i, sets: i.sets! - 1 } : i)) };
    return true;
  };
  const before = out.type === 'no_excuse' ? out.rounds : null;
  while (sessionMinutes(out) > a.sessionMin && cut());
  if (before !== null && out.rounds !== before) changes.push(`${out.rounds} rounds to fit ${a.sessionMin} minutes.`);
  return { session: out, changes };
}
