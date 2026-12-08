// Owned by plan. The free quick plan (§6): 7 dinners that share ingredients and stay under budget. No AI.
import { basket, mealTargets, portion, type MealTarget } from './meals';
import type { IngredientBook, Recipe } from './types';

export interface QuickPlanInput {
  recipes: Recipe[]; // already filtered by diet, allergies, dislikes and cooking time
  book: IngredientBook;
  day: MealTarget;
  mealsPerDay: 1 | 2 | 3;
  budgetEur: number;
  /** Last dinner of the previous week: Monday's lunch is its batch. */
  previousDinner: string | null;
  breakfast?: string; // fixed breakfast recipe for 3 meals a day
}
export interface QuickPlan { dinners: string[]; lunches: string[]; basketEur: number; underBudget: boolean; reason: string }

/** Greedy: each day, the recipe that adds the fewest new ingredients, then the cheapest; never the same dinner two days running, at most twice a week. */
export function quickPlan(i: QuickPlanInput): QuickPlan {
  if (i.recipes.length < 2) throw new Error('need at least 2 recipes to plan a week');
  const have = new Set<string>(), used: Record<string, number> = {}, dinners: string[] = [];
  const t = mealTargets(i.day, i.mealsPerDay);
  const dinnerT = t[t.length - 1]!;
  const cost = (r: Recipe) => portion(r, i.book, dinnerT).items.reduce((s, x) => { const ing = i.book[x.ingredientId]!; return s + (ing.pantry ? 0 : (x.grams / ing.packG) * ing.packEur); }, 0);
  for (let d = 0; d < 7; d++) {
    const prev = dinners[d - 1] ?? i.previousDinner;
    const ranked = i.recipes
      .filter((r) => r.id !== prev && (used[r.id] ?? 0) < 2)
      .map((r) => ({ r, fresh: r.items.filter((x) => !have.has(x.ingredientId)).length, eur: cost(r) }))
      .sort((a, b) => a.fresh - b.fresh || a.eur - b.eur || a.r.id.localeCompare(b.r.id));
    const pick = ranked[0]!.r;
    dinners.push(pick.id);
    used[pick.id] = (used[pick.id] ?? 0) + 1;
    pick.items.forEach((x) => have.add(x.ingredientId));
  }
  const lunches = [i.previousDinner ?? dinners[0]!, ...dinners.slice(0, 6)];
  const byId = Object.fromEntries(i.recipes.map((r) => [r.id, r]));
  const portions = [];
  for (let d = 0; d < 7; d++) {
    if (i.mealsPerDay === 3 && i.breakfast && byId[i.breakfast]) portions.push(portion(byId[i.breakfast]!, i.book, t[0]!));
    if (i.mealsPerDay >= 2 && byId[lunches[d]!]) portions.push(portion(byId[lunches[d]!]!, i.book, t[t.length - 2]!));
    portions.push(portion(byId[dinners[d]!]!, i.book, dinnerT));
  }
  const eur = basket(portions, i.book).totalEur;
  const under = eur <= i.budgetEur;
  return { dinners, lunches, basketEur: eur, underBudget: under, reason: under ? `€${eur.toFixed(2)} for the week, under your €${i.budgetEur} budget.` : `€${eur.toFixed(2)}: over your €${i.budgetEur} budget. Add cheaper recipes or raise the budget.` };
}
