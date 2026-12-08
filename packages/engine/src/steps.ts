// Owned by plan. Steps are a weekly average (§3.2): a 2k day is made up by a 15k day.
import { RULES } from './rules';

/** Practical step cap from the usual steps at onboarding: +2,000, rounded to 500, kept in 8k–20k. */
export function initialStepCap(usualSteps: number): number {
  return Math.min(RULES.steps.max, Math.max(RULES.steps.min, Math.round((usualSteps + 2000) / 500) * 500));
}

/** Steps needed on each remaining day (including today) to hit cap × 7 this week. `doneThisWeek` excludes today. */
export function stepsPerRemainingDay(cap: number, doneThisWeek: number, remainingDays: number): number {
  if (remainingDays <= 0) return 0;
  return Math.max(0, Math.ceil((cap * 7 - doneThisWeek) / remainingDays / 100) * 100);
}
