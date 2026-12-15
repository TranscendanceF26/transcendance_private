// Owned by plan. Calories: BMR, activity, the floor, and ±200 kcal changes (docs/product.md §3.3, §4).
import { RULES } from './rules';
import type { Body, Goal, Job } from './types';

/** Mifflin-St Jeor, kcal/day. */
export function bmr({ sex, age, heightCm, weightKg }: Body): number {
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'f' ? -161 : 5));
}

/** Activity factor from usual steps and job (same table as the onboarding prototype). */
export function activityFactor(steps: number, job: Job): number {
  const base = steps < 5000 ? 1.3 : steps < 8000 ? 1.4 : steps < 11000 ? 1.5 : 1.6;
  return base + (job === 'phys' ? 0.1 : job === 'stand' ? 0.05 : 0);
}

/** Starting calories: BMR × activity, rounded to 50. This is the pre-prep starting point (phase A). */
export function startingKcal(body: Body, steps: number, job: Job): number {
  return Math.round((bmr(body) * activityFactor(steps, job)) / 50) * 50;
}

/** The engine never sets calories under the BMR estimate (§12). */
export const kcalFloor = (body: Body) => bmr(body);

export interface Macros { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number }

/** Protein by goal (1.8 g/kg, 2 for muscle), fat 1 g/kg, carbs the rest, fibre 15 g / 1,000 kcal. */
export function macrosFor(weightKg: number, kcal: number, goal: Goal | number = 'lose'): Macros {
  if (weightKg <= 0 || kcal <= 0) throw new Error('weightKg and kcal must be positive');
  const perKg = typeof goal === 'number' ? goal : goal === 'muscle' ? RULES.proteinPerKg.muscle : RULES.proteinPerKg.lose;
  if (perKg < RULES.proteinPerKg.min || perKg > RULES.proteinPerKg.max) throw new Error('protein must be 1.6–2.2 g/kg');
  const proteinG = Math.round(weightKg * perKg);
  const fatG = Math.round(weightKg * RULES.fatPerKg);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { kcal, proteinG, fatG, carbsG, fibreG: Math.round((kcal / 1000) * RULES.fibrePer1000Kcal) };
}

/** A ±200 kcal change moves carbs only (±50 g); protein and fat stay. Refused under the floor. */
export function applyKcalChange(m: Macros, direction: 1 | -1, floor: number): { macros: Macros; refused?: string } {
  const kcal = m.kcal + direction * RULES.kcalStep;
  if (kcal < floor) return { macros: m, refused: `under your safe minimum (${floor.toLocaleString('en-GB')} kcal)` };
  const carbsG = m.carbsG + direction * RULES.carbsStepG;
  if (carbsG < 0) return { macros: m, refused: 'no carbs left to remove' };
  return { macros: { ...m, kcal, carbsG, fibreG: Math.round((kcal / 1000) * RULES.fibrePer1000Kcal) } };
}

/**
 * Calories are a weekly total (guide FAQ): eating over one day is made up over the days left, and the other way round.
 * kcal for each remaining day (including today) to land on dailyKcal × 7. `eatenThisWeek` excludes today.
 * Never under the safe floor: whatever doesn't fit stays as an overshoot for the week.
 */
export function kcalPerRemainingDay(dailyKcal: number, eatenThisWeek: number, remainingDays: number, floorKcal: number): number {
  if (remainingDays <= 0) return 0;
  return Math.max(floorKcal, Math.round((dailyKcal * 7 - eatenThisWeek) / remainingDays / 10) * 10);
}

/**
 * What a day counts for the weekly total (guide FAQ: calories are a weekly total). Cooked meals at their kcal, skipped
 * ones at what was eaten instead; a meal not marked, or skipped without a number, counts as planned: an unknown is not
 * a gap to make up.
 */
export function loggedDayKcal(meals: { eaten: boolean | null; kcal: number; kcalInstead: number | null }[]): number {
  return meals.reduce((s, m) => s + (m.eaten === false && m.kcalInstead !== null ? m.kcalInstead : m.kcal), 0);
}

/**
 * The kcal for each day left this week so the week lands on its total (dailyKcal × 7), given what the days so far
 * counted (loggedDayKcal). null when nothing needs to change: no day left, or less than RULES.weeklyBalanceMinKcal
 * away from what the days left are already sized for.
 */
export function weeklyBalance(dailyKcal: number, daysSoFar: number[], plannedLeft: number, floorKcal: number): number | null {
  const left = 7 - daysSoFar.length;
  if (left <= 0) return null;
  const perDay = kcalPerRemainingDay(dailyKcal, daysSoFar.reduce((a, b) => a + b, 0), left, floorKcal);
  return Math.abs(perDay - plannedLeft) < RULES.weeklyBalanceMinKcal ? null : perDay;
}
