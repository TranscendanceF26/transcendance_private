// Owned by plan. The calorie journey (§3.4): one decision a night, with a reason the user reads in My data.
import { RULES } from './rules';
import type { Direction, Trend } from './trend';
import type { Goal } from './types';

export type Phase = 'pre_prep' | 'deficit_down' | 'deficit_up' | 'reverse' | 'step_zero' | 'lean_bulk' | 'reset';

export interface PhaseState {
  phase: Phase;
  goal: Goal;
  kcal: number;
  /** kcal of the optimised maintenance once pre-prep found it. */
  maintenanceKcal: number | null;
  floorKcal: number;
  /** ISO datetime of the last kcal change or phase change. */
  lastChangeAt: string;
  phaseStartedAt: string;
  /** Fatigue signals ticked this week (performance drop, food obsession, poor sleep…). */
  fatigueSignals: number;
  /** The user says they've reached the body composition they wanted (B → C). */
  compositionReached: boolean;
  /** The user says fat gained in lean bulk reached their tolerance (D → E). */
  fatToleranceReached: boolean;
}

export interface Decision {
  kcalDelta: -200 | 0 | 200;
  phase: Phase;
  maintenanceKcal: number | null;
  /** Shown to the user, e.g. "Weight flat for 3 days in fat loss: −200 kcal (carbs −50 g)." */
  reason: string;
}

const hoursBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 3_600_000;
const daysBetween = (a: string, b: string) => hoursBetween(a, b) / 24;
const WORD: Record<Direction, string> = { down: 'going down', flat: 'flat', up: 'going up' };
const NAME: Record<Phase, string> = {
  pre_prep: 'pre-prep', deficit_down: 'fat loss', deficit_up: 'fat loss (climbing back)', reverse: 'reverse diet',
  step_zero: 'Step Zero', lean_bulk: 'lean bulk', reset: 'reset',
};

/** Where a user goes once pre-prep has found their maintenance (§3.4 "Mapping onboarding goals"). */
export function afterPrePrep(goal: Goal): Phase {
  return goal === 'muscle' ? 'lean_bulk' : goal === 'unsure' ? 'step_zero' : 'deficit_down';
}

export function decide(s: PhaseState, trend: Trend | null, now: string): Decision {
  const keep = (reason: string): Decision => ({ kcalDelta: 0, phase: s.phase, maintenanceKcal: s.maintenanceKcal, reason });
  const change = (kcalDelta: -200 | 200, reason: string, phase = s.phase, maintenanceKcal = s.maintenanceKcal): Decision => {
    if (kcalDelta < 0 && s.kcal - RULES.kcalStep < s.floorKcal)
      return { kcalDelta: 0, phase, maintenanceKcal, reason: `${reason} Not applied: it would go under your safe minimum (${s.floorKcal} kcal).` };
    return { kcalDelta, phase, maintenanceKcal, reason: `${reason} ${kcalDelta > 0 ? '+' : '−'}200 kcal (carbs ${kcalDelta > 0 ? '+' : '−'}50 g).` };
  };
  const move = (phase: Phase, reason: string, maintenanceKcal = s.maintenanceKcal): Decision => ({ kcalDelta: 0, phase, maintenanceKcal, reason });

  // Exits that don't depend on the scale
  if (s.phase === 'lean_bulk' && s.fatToleranceReached) return move('reset', 'You reached your fat tolerance: reset phase (4–6 weeks of deficit, then reverse diet).');
  if (s.phase === 'reset' && daysBetween(s.phaseStartedAt, now) >= RULES.resetWeeks.max * 7) return move('reverse', 'Six weeks of reset done: reverse diet to close the deficit.');
  if ((s.phase === 'deficit_down' || s.phase === 'deficit_up') && s.compositionReached) return move('reverse', 'You reached the body you wanted: reverse diet to close the deficit, with zero deviation.');

  if (hoursBetween(s.lastChangeAt, now) < RULES.waitHoursAfterChange) return keep('Waiting 72 h after the last change before judging.');
  if (!trend) return keep('Not enough morning weigh-ins this week to judge (5 needed).');
  const d = trend.direction;
  const why = `Weight ${WORD[d]} (${trend.slopeKgPerWeek > 0 ? '+' : ''}${trend.slopeKgPerWeek} kg/week) in ${NAME[s.phase]}.`;

  switch (s.phase) {
    case 'pre_prep':
      if (d === 'flat') return change(200, `${why} Looking for your highest maintenance:`);
      if (d === 'up') {
        const m = s.kcal - RULES.kcalStep; // one step back = optimised maintenance
        const next = afterPrePrep(s.goal);
        const startKcal = next === 'lean_bulk' ? Math.round((m * (1 + RULES.leanBulkSurplus)) / 50) * 50 : m;
        return { kcalDelta: 0, phase: next, maintenanceKcal: m, reason: `${why} Maintenance found at ${m} kcal: ${NAME[next]} starts at ${startKcal} kcal.` };
      }
      return keep(`${why} Nothing to change.`);
    case 'deficit_down':
    case 'reset':
      if (s.fatigueSignals >= RULES.strongFatigueSignals && s.phase === 'deficit_down')
        return move('deficit_up', `Fatigue signals are strong (${s.fatigueSignals} this week): climbing back towards maintenance.`);
      if (d === 'flat') return change(-200, `${why}`);
      return keep(`${why} Nothing to change.`);
    case 'deficit_up':
      if (s.maintenanceKcal !== null && s.kcal >= s.maintenanceKcal) return move('deficit_down', 'Back at maintenance: fat loss starts again.');
      if (d === 'flat') return change(200, `${why}`);
      return keep(`${why} Nothing to change.`);
    case 'reverse':
      if (d === 'down') return change(200, `${why}`);
      return move('step_zero', `${why} No longer going down: this is your optimised maintenance. Step Zero reached.`, s.kcal);
    case 'lean_bulk':
      if (d === 'down' || s.fatigueSignals >= RULES.strongFatigueSignals) return change(200, d === 'down' ? why : `Deficit fatigue (${s.fatigueSignals} signals):`);
      return keep(`${why} Keep going.`);
    case 'step_zero':
      return keep(`${why} You're at Step Zero: keep it.`);
  }
}

/** Starting calories when entering a phase (lean bulk starts at +5 % of maintenance). */
export function entryKcal(phase: Phase, maintenanceKcal: number, currentKcal: number): number {
  return phase === 'lean_bulk' ? Math.round((maintenanceKcal * (1 + RULES.leanBulkSurplus)) / 50) * 50 : currentKcal;
}
