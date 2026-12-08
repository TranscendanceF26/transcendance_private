// Owned by plan. "Claude proposes, the engine decides" (§7b): every change from the coach chat or Claude goes through here.
import type { ChangeResult, ProposedChange } from '@stepzero/contracts';

export interface ValidationContext {
  floorKcal: number;
  /** Body areas the user reported as injured or painful, from context notes (e.g. 'knee', 'lower_back'). */
  injuredAreas: string[];
  /** Areas each exercise loads, from the exercise library. */
  exerciseAreas: Record<string, string[]>;
  repRange: { min: number; max: number };
}

export function validateChange(change: ProposedChange, ctx: ValidationContext): ChangeResult {
  const ok = (reason: string): ChangeResult => ({ change, applied: true, reason });
  const no = (reason: string): ChangeResult => ({ change, applied: false, reason });
  switch (change.kind) {
    case 'kcal_target':
      if (change.kcal < ctx.floorKcal) return no(`${change.kcal} kcal is under your safe minimum (${ctx.floorKcal} kcal).`);
      return ok(`Calories set to ${change.kcal} kcal.`);
    case 'swap_exercise': {
      const hurt = (ctx.exerciseAreas[change.to] ?? []).filter((a) => ctx.injuredAreas.includes(a));
      if (hurt.length) return no(`${change.to} loads your ${hurt.join(' and ').replace('_', ' ')}, which you said hurts.`);
      if (!(change.to in ctx.exerciseAreas)) return no(`${change.to} isn't in the exercise library.`);
      return ok(`${change.from} replaced by ${change.to}.`);
    }
    case 'set_reps':
      if (change.sets < 1 || change.sets > 6) return no('Between 1 and 6 sets per exercise.');
      if (change.repsMin < ctx.repRange.min || change.repsMax > ctx.repRange.max || change.repsMin > change.repsMax)
        return no(`Reps stay between ${ctx.repRange.min} and ${ctx.repRange.max}.`);
      return ok(`${change.sets} × ${change.repsMin}–${change.repsMax}.`);
    case 'portion_shift': {
      const more = Object.values(change.moreG).reduce((a, b) => a + b, 0), less = Object.values(change.lessG).reduce((a, b) => a + b, 0);
      if (more < 0 || less < 0) return no('Grams must be positive.');
      return ok('Portion shifted; the engine recalculates the grams to keep the same calories and protein.');
    }
  }
}

export const validateChanges = (changes: ProposedChange[], ctx: ValidationContext) => changes.map((c) => validateChange(c, ctx));
