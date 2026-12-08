// Owned by plan. Grams per ingredient (§6), ported from the prototype's portion(), and the weekly basket.
import { RULES } from './rules';
import type { IngredientBook, Recipe } from './types';

export interface MealTarget { kcal: number; proteinG: number }
export interface Portion {
  items: { ingredientId: string; grams: number }[];
  kcal: number; proteinG: number; fatG: number; carbsG: number;
  /** Distance from the target (portion − target). kcal stays within ~3 % (rounding); a big protein gap means the recipe is low in protein for this user: an optimisation, not a failure. */
  gap: { kcal: number; proteinG: number };
}

const clamp = (x: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, x));
function mac(book: IngredientBook, id: string, g: number) {
  const x = book[id];
  if (!x) throw new Error(`unknown ingredient ${id}`);
  return { kcal: (x.kcal * g) / 100, p: (x.proteinG * g) / 100, f: (x.fatG * g) / 100, c: (x.carbsG * g) / 100 };
}

/** Meal targets for each slot of the day: kcal × share, protein split evenly. */
export function mealTargets(day: MealTarget, mealsPerDay: 1 | 2 | 3): MealTarget[] {
  return RULES.mealShares[mealsPerDay].map((share) => ({ kcal: day.kcal * share, proteinG: day.proteinG / mealsPerDay }));
}

/**
 * Calories first, macros second (the coach: "le total calorique est roi").
 * 1. Macro balance: protein sources aim at the meal's protein, carb sources fill the remaining kcal, both within soft scales.
 * 2. Calories: if the meal is still off by more than 3 %, the protein and carb sources are scaled together until it hits,
 *    whatever the scales say. Protein then lands where it lands: `gap.proteinG` tells the library which recipes are low.
 * Fixed items (vegetables, oil) stay as written unless they alone are over the meal. Grams round to 5 g (1 g under 30 g).
 */
export function portion(recipe: Recipe, book: IngredientBook, t: MealTarget): Portion {
  const P = recipe.items.filter((i) => i.role === 'p'), C = recipe.items.filter((i) => i.role === 'c'), V = recipe.items.filter((i) => i.role === 'v');
  const sum = (list: typeof recipe.items, f: (m: ReturnType<typeof mac>) => number, k = 1) => list.reduce((s, i) => s + f(mac(book, i.ingredientId, i.grams * k)), 0);
  // 1. Macro balance. Carb sources carry protein too (pasta, bread), so re-balance a few times:
  // the prototype did one pass and could land ~12 g over the protein target.
  const pBase = sum(P, (m) => m.p), cBase = sum(C, (m) => m.kcal), pKcal = sum(P, (m) => m.kcal), vKcal = sum(V, (m) => m.kcal);
  let kp = 1, kc = 1, kv = 1;
  for (let pass = 0; pass < 4; pass++) {
    kp = pBase > 0 ? clamp((t.proteinG - sum(V, (m) => m.p) - sum(C, (m) => m.p, kc)) / pBase, RULES.portion.proteinScale) : 1;
    kc = cBase > 0 ? clamp((t.kcal - vKcal - pKcal * kp) / cBase, RULES.portion.carbScale) : 1;
  }
  // 2. Calories are not negotiable.
  const scaled = pKcal * kp + cBase * kc;
  if (Math.abs(vKcal + scaled - t.kcal) > t.kcal * RULES.portion.kcalTolerance) {
    if (scaled > 0 && t.kcal > vKcal) { const g = (t.kcal - vKcal) / scaled; kp *= g; kc *= g; }
    else { const g = t.kcal / (vKcal + scaled); kp *= g; kc *= g; kv = g; } // the fixed items alone are over the meal
  }
  const items = recipe.items.map(({ ingredientId, grams, role }) => {
    const q = grams * (role === 'p' ? kp : role === 'c' ? kc : kv);
    return { ingredientId, grams: q < RULES.portion.exactUnderG ? Math.round(q) : Math.round(q / RULES.portion.roundG) * RULES.portion.roundG };
  });
  const tot = items.reduce((a, i) => { const m = mac(book, i.ingredientId, i.grams); return { kcal: a.kcal + m.kcal, p: a.p + m.p, f: a.f + m.f, c: a.c + m.c }; }, { kcal: 0, p: 0, f: 0, c: 0 });
  const kcal = Math.round(tot.kcal), proteinG = Math.round(tot.p);
  return { items, kcal, proteinG, fatG: Math.round(tot.f), carbsG: Math.round(tot.c), gap: { kcal: kcal - Math.round(t.kcal), proteinG: proteinG - Math.round(t.proteinG) } };
}

export interface BasketRow { ingredientId: string; name: string; grams: number; packs: number; packG: number; eur: number }
export interface Basket { rows: BasketRow[]; totalEur: number }

/** Adds up a week of portions into packs to buy, most expensive first. Pantry items count as one pack. */
/** Portions the household eats of each meal: the user, the other adults (same portion), and the children (smaller). */
export const householdPortions = (adults: number, kids: number) => Math.round((Math.max(1, adults) + RULES.kidPortion * Math.max(0, kids)) * 10) / 10;

/** The week's groceries, for `people` portions of every meal (see householdPortions). */
export function basket(portions: Portion[], book: IngredientBook, people = 1): Basket {
  const g: Record<string, number> = {};
  for (const p of portions) for (const i of p.items) g[i.ingredientId] = (g[i.ingredientId] ?? 0) + Math.round(i.grams * people);
  const rows = Object.entries(g).map(([id, grams]) => {
    const x = book[id]!;
    const packs = x.pantry ? 1 : Math.max(1, Math.ceil(grams / x.packG));
    return { ingredientId: id, name: x.name, grams, packs, packG: x.packG, eur: Math.round(packs * x.packEur * 100) / 100 };
  }).sort((a, b) => b.eur - a.eur);
  return { rows, totalEur: Math.round(rows.reduce((s, r) => s + r.eur, 0) * 100) / 100 };
}
