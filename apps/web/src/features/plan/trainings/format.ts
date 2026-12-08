// Owned by plan. Small pure helpers for My trainings (tested in format.test.ts).
import type { WorkoutDetail } from '@stepzero/contracts';

type Ex = WorkoutDetail['exercises'][number];

/** 90 → "1:30". */
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

/** The local date as YYYY-MM-DD. */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
export const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));
/** "Tue 8 Dec". */
export const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "8–12 reps · 26 kg" (or "bodyweight"). */
export function target(e: Pick<Ex, 'repsMin' | 'repsMax' | 'loadKg'>) {
  const reps = e.repsMin === e.repsMax ? `${e.repsMin}` : `${e.repsMin}–${e.repsMax}`;
  return `${reps} reps · ${e.loadKg === null ? 'bodyweight' : `${e.loadKg} kg`}`;
}

/** "9, 9, 8 × 26 kg", or "First time". */
export function lastTimeText(l: Ex['lastTime']) {
  if (!l || !l.sets.length) return 'First time';
  const kg = [...new Set(l.sets.map((s) => s.loadKg).filter((k) => k !== null))];
  return `${l.sets.map((s) => s.reps ?? '–').join(', ')}${kg.length ? ` × ${kg.join('/')} kg` : ''}`;
}

/** About how long the session takes (the engine's estimate: 40 s a set plus its rest, or the rounds, plus a 5-minute warm-up). */
export function minutes(w: Pick<WorkoutDetail, 'type' | 'rounds' | 'exercises'>) {
  if (w.type === 'no_excuse') {
    const round = w.exercises.reduce((t, e) => t + (e.workS ?? 30) + e.restS, 0), r = w.rounds ?? 4;
    return Math.round((r * round + (r - 1) * ROUND_REST_S) / 60) + 5;
  }
  return Math.round(w.exercises.reduce((t, e) => t + e.sets * (40 + e.restS), 0) / 60) + 5;
}
export const ROUND_REST_S = 90;

/** The steps of a no-excuse session, in order: work, rest, …, then a round rest between rounds. */
export type Step = { kind: 'work' | 'rest' | 'round'; k: number; round: number; s: number };
export function circuit(w: Pick<WorkoutDetail, 'rounds' | 'exercises'>): Step[] {
  const out: Step[] = [], r = w.rounds ?? 4;
  for (let round = 1; round <= r; round++) {
    if (round > 1) out.push({ kind: 'round', k: 0, round, s: ROUND_REST_S });
    w.exercises.forEach((e, k) => {
      out.push({ kind: 'work', k, round, s: e.workS ?? 30 });
      if (k < w.exercises.length - 1 && e.restS) out.push({ kind: 'rest', k, round, s: e.restS });
    });
  }
  return out;
}
