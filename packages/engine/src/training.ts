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
