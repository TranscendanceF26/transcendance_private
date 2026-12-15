// Owned by plan. The calorie journey (the coach's five phases, docs/product.md §3.4): one decision a night, with a reason the user reads in My data.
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
  /** The last kcal change (−200, +200), 0 if the last change was a phase change. */
  lastKcalDelta: -200 | 0 | 200;
  phaseStartedAt: string;
  /** Eating-disorder answer: no deficit phase, ever. */
  noDeficit?: boolean;
  /** Fatigue signals ticked this week (performance drop, food obsession, poor sleep…). */
  fatigueSignals: number;
  /** The user says they've reached the body composition they wanted (B → C, E → C), or, at Step Zero, that they want to
   * start building (Step Zero → D: the guide's long-term cycle starts from Step Zero). */
  compositionReached: boolean;
  /** The user says fat gained in lean bulk reached their tolerance (D → E). */
  fatToleranceReached: boolean;
  /** The phase before the open one (null at the start): a reverse diet that closes a reset goes back to lean bulk. */
  previousPhase?: Phase | null;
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
/** After an eating-disorder answer (noDeficit), the plan stays at maintenance: no deficit, no bulk-and-cut cycle. */
export function afterPrePrep(goal: Goal, noDeficit = false): Phase {
  if (noDeficit) return 'step_zero';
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
  if (s.phase === 'reset' && s.compositionReached) return move('reverse', 'Back to the body you like: reverse diet to close the reset.');
  if (s.phase === 'reset' && daysBetween(s.phaseStartedAt, now) >= RULES.resetDeficitMaxWeeks * 7)
    return move('reverse', `${RULES.resetDeficitMaxWeeks} weeks of reset deficit done: reverse diet to close it (4–6 weeks in total).`);
  if ((s.phase === 'deficit_down' || s.phase === 'deficit_up') && s.compositionReached) return move('reverse', 'You reached the body you wanted: reverse diet to close the deficit, with zero deviation.');
  // Guide, "Cycle optimal": from Step Zero, the long term alternates lean bulks and resets. The user starts it (their
  // body, their timing); after an eating-disorder answer there is no cycle (a reset is a deficit).
  if (s.phase === 'step_zero' && s.compositionReached && !s.noDeficit)
    return move('lean_bulk', 'You chose to build: lean bulk starts at your maintenance + 5 % (the cycle of lean bulks and resets).');

  if (hoursBetween(s.lastChangeAt, now) < RULES.waitHoursAfterChange) return keep('Waiting 72 h after the last change before judging.');
  if (!trend) return keep('Not enough morning weigh-ins this week to judge (5 needed).');
  const d = trend.direction;
  const why = `Weight ${WORD[d]} (${trend.slopeKgPerWeek > 0 ? '+' : ''}${trend.slopeKgPerWeek} kg/week) in ${NAME[s.phase]}.`;

  switch (s.phase) {
    case 'pre_prep':
      if (d === 'flat') return change(200, `${why} Looking for your highest maintenance:`);
      if (d === 'up') {
        const m = s.kcal - RULES.kcalStep; // one step back = optimised maintenance
        const next = afterPrePrep(s.goal, s.noDeficit);
        const startKcal = next === 'lean_bulk' ? Math.round((m * (1 + RULES.leanBulkSurplus)) / 50) * 50 : m;
        return { kcalDelta: 0, phase: next, maintenanceKcal: m, reason: `${why} Maintenance found at ${m} kcal: ${NAME[next]} starts at ${startKcal} kcal.` };
      }
      return keep(`${why} Nothing to change.`);
    case 'deficit_down':
    case 'reset':
      if (s.phase === 'deficit_down') {
        // Guide B, step 2: the descent ends on strong fatigue, or when the weight stalls despite the last −200.
        if (s.fatigueSignals >= RULES.strongFatigueSignals)
          return move('deficit_up', `Fatigue signals are strong (${s.fatigueSignals} this week): climbing back towards maintenance.`);
        if (d === 'flat' && s.lastKcalDelta === -200)
          return move('deficit_up', `${why} Still flat after the last −200 kcal: climbing back towards maintenance, then down again.`);
      }
      if (d === 'flat') return change(-200, `${why}`);
      return keep(`${why} Nothing to change.`);
    case 'deficit_up':
      // Guide B, step 3: same protocol as pre-prep, then the descent starts again from maintenance − 200.
      if (s.maintenanceKcal !== null && s.kcal >= s.maintenanceKcal) return change(-200, 'Back at maintenance: fat loss starts again.', 'deficit_down');
      if (d === 'up') return change(-200, `${why} Maintenance found at ${s.kcal - RULES.kcalStep} kcal: fat loss starts again.`, 'deficit_down', s.kcal - RULES.kcalStep);
      if (d === 'flat') return change(200, `${why}`);
      return keep(`${why} Nothing to change.`);
    case 'reverse': {
      if (d === 'down') return change(200, `${why}`);
      // Guide C: stable weight = change nothing; once an increase no longer brings a downward trend, maintenance is reached.
      const raisedHere = s.lastKcalDelta === 200 && Date.parse(s.lastChangeAt) >= Date.parse(s.phaseStartedAt);
      if (!raisedHere) return keep(`${why} Stable: nothing to change.`);
      // Guide E: a reset is a deficit then a reverse diet, and the cycle goes on with the next lean bulk.
      if (s.previousPhase === 'reset' && !s.noDeficit)
        return move('lean_bulk', `${why} No longer going down: maintenance found again, the reset is done. Next lean bulk at +5 %.`, s.kcal);
      return move('step_zero', `${why} No longer going down: this is your optimised maintenance. Step Zero reached.`, s.kcal);
    }
    case 'lean_bulk':
      if (d === 'down' || s.fatigueSignals >= RULES.bulkFatigueSignals) return change(200, d === 'down' ? why : `Deficit fatigue (${s.fatigueSignals} signal${s.fatigueSignals > 1 ? 's' : ''}):`);
      return keep(`${why} Keep going.`);
    case 'step_zero':
      return keep(`${why} You're at Step Zero: keep it.`);
  }
}

/** Starting calories when entering a phase (lean bulk starts at +5 % of maintenance). */
export function entryKcal(phase: Phase, maintenanceKcal: number, currentKcal: number): number {
  return phase === 'lean_bulk' ? Math.round((maintenanceKcal * (1 + RULES.leanBulkSurplus)) / 50) * 50 : currentKcal;
}

/** The phases ahead for a new plan (the results page of onboarding and My data's journey). Docs: product.md §3. */
export function plannedJourney(goal: Goal, noDeficit = false): { phase: Phase; title: string; text: string }[] {
  const pre = { phase: 'pre_prep' as const, title: 'Pre-prep', text: 'Find the most you can eat without gaining' };
  const zero = { phase: 'step_zero' as const, title: 'Step Zero', text: 'Your new normal: steady habits' };
  if (noDeficit) return [pre, { ...zero, text: 'Steady habits, no deficit' }];
  // Guide, "Cycle optimal": the long term alternates lean bulks and resets, once the user is at a body they like.
  const cycle = [{ phase: 'lean_bulk' as const, title: 'Lean bulk', text: '+5 % above maintenance, build' }, { phase: 'reset' as const, title: 'Reset', text: '4–6 weeks to remove the fat gained' }, { phase: 'lean_bulk' as const, title: 'Repeat', text: 'Build again' }];
  if (goal === 'muscle') return [pre, ...cycle];
  // Guide FAQ: a beginner first reaches Step Zero (a body they feel good in), then keeps applying the system.
  if (goal === 'unsure') return [pre, zero, ...cycle];
  return [pre, { phase: 'deficit_down', title: 'Fat loss', text: '−200 kcal at a time' }, { phase: 'reverse', title: 'Reverse diet', text: 'Back up, no regain' }, zero, ...cycle];
}
