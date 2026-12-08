// Owned by plan. The recipe generator: fills recipe templates with ingredients that fit the user, ranks the dishes for
// them, and plans their week. No AI, deterministic: the same inputs give the same week. Every dish is then sized by
// portion() so each meal hits its calories (the coach: calories first, macros second).
//
// Ideas taken from how HelloFresh runs its weekly menu: a ranked menu the user can browse and pick from, a box filled
// for them if they don't pick, swapping the protein or the side of any dish, labels (quick, veggie…), and a menu that
// balances ratings, ingredient cost and variety. Our extra: dishes in a week share ingredients, and grams fit each user.
import { RULES } from './rules';
import { basket, mealTargets, portion, type MealTarget, type Portion } from './meals';
import type { Animal, Diet, FoodPrefs, GeneratedRecipe, Goal, Ingredient, IngredientBook, RecipeTag, RecipeTemplate } from './types';

const PLANT_OK: Record<Diet, (Animal | undefined)[]> = {
  vegan: [undefined],
  vegetarian: [undefined, 'egg', 'dairy'],
  pescatarian: [undefined, 'egg', 'dairy', 'fish', 'shellfish'],
  halal: [undefined, 'egg', 'dairy', 'fish', 'shellfish', 'meat', 'poultry'], // DEFAULT: meat and poultry bought halal; never pork
  omnivore: [undefined, 'egg', 'dairy', 'fish', 'shellfish', 'meat', 'poultry', 'pork'],
};
export const fitsDiet = (i: Ingredient, diet: Diet) => PLANT_OK[diet].includes(i.animal);
export const allowed = (i: Ingredient, p: FoodPrefs) =>
  fitsDiet(i, p.diet) && !(i.allergens ?? []).some((a) => p.allergens.includes(a)) && !p.dislikes.includes(i.id);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Capital letter at the start of every sentence (a step can start with "{carb.cook}."). */
const sentences = (s: string) => s.replace(/(^|[.!?]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
const ing = (book: IngredientBook, id: string) => {
  const x = book[id];
  if (!x) throw new Error(`unknown ingredient ${id}`);
  return x;
};
/** Replaces {slot} with the ingredient's label (names) or noun (subtitles, steps), and {slot.cook} with how to cook it. */
function fill(text: string, choices: Record<string, string>, book: IngredientBook, form: 'label' | 'noun' = 'noun'): string {
  return text.replace(/\{(\w+)(\.cook)?\}/g, (all, key: string, cook?: string) => {
    const id = choices[key];
    if (!id) return all;
    const x = ing(book, id);
    const label = x.label ?? x.name.toLowerCase();
    return cook ? (x.cook ?? 'prepare it') : form === 'noun' ? (x.noun ?? label) : label;
  });
}

/** Same dish, same id, for everyone: "bowl:chicken+rice+broccoli". */
export const recipeId = (t: RecipeTemplate, choices: Record<string, string>) => `${t.id}:${t.slots.map((s) => choices[s.key]).join('+')}`;

export function compose(t: RecipeTemplate, book: IngredientBook, choices: Record<string, string>): GeneratedRecipe {
  const items = [
    ...t.slots.map((s) => ({ ingredientId: choices[s.key]!, grams: s.grams, role: s.role })),
    ...t.fixed,
  ];
  return {
    id: recipeId(t, choices), templateId: t.id, meal: t.meal, difficulty: t.difficulty, minutes: t.minutes,
    name: cap(fill(t.name, choices, book, 'label')), subtitle: fill(t.subtitle, choices, book),
    items, choices, steps: t.steps.map((s) => sentences(fill(s, choices, book))), utensils: t.utensils, tags: recipeTags(items, book, t.minutes),
  };
}

/** Meal-kit labels for any dish, from what's in it: quick, vegan, veggie, pescatarian, high protein. */
export function recipeTags(items: { ingredientId: string; grams: number }[], book: IngredientBook, minutes: number): RecipeTag[] {
  const all = items.map((i) => ing(book, i.ingredientId));
  const animals = new Set(all.map((i) => i.animal));
  const has = (...a: Animal[]) => a.some((x) => animals.has(x));
  const base = items.reduce((m, i) => { const x = ing(book, i.ingredientId); return { kcal: m.kcal + (x.kcal * i.grams) / 100, p: m.p + (x.proteinG * i.grams) / 100 }; }, { kcal: 0, p: 0 });
  const tags: RecipeTag[] = [];
  if (minutes <= 20) tags.push('quick');
  if (all.every((i) => !i.animal)) tags.push('vegan');
  if (!has('meat', 'poultry', 'pork', 'fish', 'shellfish')) tags.push('veggie');
  else if (!has('meat', 'poultry', 'pork')) tags.push('pescatarian');
  if (base.kcal > 0 && (base.p * 4) / base.kcal >= 0.3) tags.push('high_protein'); // DEFAULT: 30 %+ of kcal from protein
  return tags;
}

/** Every dish the user can eat: each template × each allowed choice per slot, within their cooking time. */
export function generateRecipes(templates: RecipeTemplate[], book: IngredientBook, prefs: FoodPrefs): GeneratedRecipe[] {
  const out: GeneratedRecipe[] = [];
  for (const t of templates) {
    if (t.minutes > prefs.maxMinutes) continue;
    if (!t.fixed.every((f) => allowed(ing(book, f.ingredientId), prefs))) continue;
    const options = t.slots.map((s) => s.options.filter((id) => allowed(ing(book, id), prefs)));
    if (options.some((o) => o.length === 0)) continue;
    const walk = (i: number, choices: Record<string, string>) => {
      if (i === t.slots.length) return void out.push(compose(t, book, choices));
      for (const id of options[i]!) walk(i + 1, { ...choices, [t.slots[i]!.key]: id });
    };
    walk(0, {});
  }
  return out;
}

/** Rebuilds a dish from its id (stored on meals), or null if the template or an ingredient is gone. */
export function fromId(id: string, templates: RecipeTemplate[], book: IngredientBook): GeneratedRecipe | null {
  const [tid, rest] = id.split(':');
  const t = templates.find((x) => x.id === tid);
  const ids = rest?.split('+') ?? [];
  if (!t || ids.length !== t.slots.length || ids.some((x, i) => !book[x] || !t.slots[i]!.options.includes(x))) return null;
  return compose(t, book, Object.fromEntries(t.slots.map((s, i) => [s.key, ids[i]!])));
}

/** HelloFresh-style swap: change the protein (or any slot) of a dish. Refused with a reason if it doesn't fit the user. */
export function swap(recipe: GeneratedRecipe, slot: string, ingredientId: string, templates: RecipeTemplate[], book: IngredientBook, prefs: FoodPrefs): { recipe: GeneratedRecipe } | { refused: string } {
  const t = templates.find((x) => x.id === recipe.templateId);
  const s = t?.slots.find((x) => x.key === slot);
  if (!t || !s) return { refused: `This dish has no ${slot} to swap.` };
  if (!s.options.includes(ingredientId)) return { refused: `${book[ingredientId]?.name ?? ingredientId} doesn't go in this dish.` };
  const x = ing(book, ingredientId);
  if (!allowed(x, prefs)) return { refused: `${x.name} doesn't fit your diet, allergies or dislikes.` };
  return { recipe: compose(t, book, { ...recipe.choices, [slot]: ingredientId }) };
}

/** € for one portion: what the grams cost at pack price. Pantry items (oil, sauces) are bought once a week, not per dish. */
export const portionCost = (p: Portion, book: IngredientBook) =>
  p.items.reduce((s, x) => { const i = ing(book, x.ingredientId); return s + (i.pantry ? 0 : (x.grams / i.packG) * i.packEur); }, 0);

export interface MenuInput {
  templates: RecipeTemplate[]; book: IngredientBook; prefs: FoodPrefs; goal: Goal;
  day: MealTarget; mealsPerDay: 1 | 2 | 3; budgetEur: number;
  /** Monday of the week (YYYY-MM-DD): rotates the menu from one week to the next. */
  weekStart: string;
  /** The user's stars (1–5) on dishes they cooked. 1 star = never again. */
  ratings?: Record<string, number>;
  /** Portions bought of every meal (householdPortions): the budget is for the whole household. Default 1. */
  people?: number;
  /** false: a fresh recipe at lunch too, instead of yesterday's dinner. Default true. */
  batchCook?: boolean;
}
export interface MenuItem { recipe: GeneratedRecipe; portion: Portion; costEur: number; score: number }

/** Small, stable per-week noise so the menu rotates every week but stays the same within a week. */
function jitter(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Ranks every dish for this user (lower score = better): protein close to the meal's target (calories are always hit
 * by portion()), cheap for their budget, bigger plates when losing fat, their ratings, and a weekly rotation.
 */
export function rankDishes(i: MenuInput, meal: 'main' | 'breakfast', costWeight = 0.5): MenuItem[] {
  const t = mealTargets(i.day, i.mealsPerDay);
  const target = meal === 'breakfast' ? t[0]! : t[t.length - 1]!;
  const perMealBudget = i.budgetEur / 7 / i.mealsPerDay;
  return generateRecipes(i.templates.filter((x) => x.meal === meal), i.book, i.prefs)
    .filter((r) => (i.ratings?.[r.id] ?? 3) > 1)
    .map((recipe) => {
      const p = portion(recipe, i.book, target);
      const costEur = portionCost(p, i.book);
      // Under the protein target costs; over it is fine up to +25 % (the guide's range tops at 2.2 g/kg vs our 1.8–2 g/kg target).
      const over = Math.max(0, p.gap.proteinG - 0.25 * target.proteinG);
      const protein = p.gap.proteinG < 0 ? -p.gap.proteinG / target.proteinG : (0.5 * over) / target.proteinG;
      const grams = p.items.reduce((s, x) => s + x.grams, 0);
      const satiety = i.goal === 'lose' ? 0.2 * (p.kcal / grams) : 0; // kcal per gram: lower = bigger plate for the same kcal
      const rating = i.ratings?.[recipe.id] ? (3 - i.ratings[recipe.id]!) * 0.15 : 0;
      const score = 1.5 * protein + costWeight * (costEur / perMealBudget) + satiety + rating + 0.25 * jitter(i.weekStart + recipe.id);
      return { recipe, portion: p, costEur: Math.round(costEur * 100) / 100, score };
    })
    .sort((a, b) => a.score - b.score || a.recipe.id.localeCompare(b.recipe.id));
}

/** The weekly menu to browse (like HelloFresh's): the best dishes for the user, at most 3 per template and 3 per protein so it stays varied. */
export function weekMenu(i: MenuInput, size = 24): MenuItem[] {
  const count: Record<string, number> = {};
  const take = (k: string) => (count[k] = (count[k] ?? 0) + 1) <= 3;
  return rankDishes(i, 'main').filter((m) => {
    const t = `t:${m.recipe.templateId}`, p = `p:${m.recipe.choices.protein}`;
    if ((count[t] ?? 0) >= 3 || (count[p] ?? 0) >= 3) return false;
    return take(t) && take(p);
  }).slice(0, size);
}

export interface WeekPlan {
  dinners: string[]; lunches: string[]; breakfasts: string[];
  recipes: Record<string, GeneratedRecipe>;
  basketEur: number; underBudget: boolean; reason: string;
}

/**
 * The week the engine picks when the user doesn't (HelloFresh fills the box for you). 7 dinners, greedy: the best-ranked
 * dish that adds the fewest new ingredients, never the same template two days running, a template at most twice and a
 * protein at most twice a week, never the same dish (template + protein) twice. Lunch = yesterday's dinner (batch cooking). Over budget: re-plan with cost weighing more.
 */
export function planWeek(i: MenuInput & { previousDinner?: string | null }): WeekPlan {
  let plan: WeekPlan | null = null;
  for (const costWeight of [0.5, 1.5, 4]) {
    plan = planOnce(i, costWeight);
    if (plan.underBudget) return plan;
  }
  return plan!;
}

function planOnce(i: MenuInput & { previousDinner?: string | null }, costWeight: number): WeekPlan {
  const ranked = rankDishes(i, 'main', costWeight);
  if (ranked.length < 2) throw new Error('not enough dishes fit these preferences to plan a week');
  const have = new Set<string>(), byTemplate: Record<string, number> = {}, byProtein: Record<string, number> = {};
  const picked: MenuItem[] = [];
  const fresh2 = i.batchCook === false && i.mealsPerDay >= 2;
  for (let d = 0; d < (fresh2 ? 14 : 7); d++) {
    const prevTemplate = picked[d - 1]?.recipe.templateId ?? i.previousDinner?.split(':')[0];
    // Rules from strict to loose: with very narrow preferences there may not be 7 distinct dishes, so they relax in turn.
    const sameDish = (m: MenuItem) => picked.some((x) => x.recipe.templateId === m.recipe.templateId && x.recipe.choices.protein === m.recipe.choices.protein);
    const levels: ((m: MenuItem) => boolean)[] = [
      (m) => !sameDish(m) && m.recipe.templateId !== prevTemplate && (byTemplate[m.recipe.templateId] ?? 0) < 2 && (byProtein[m.recipe.choices.protein ?? ''] ?? 0) < 2,
      (m) => !sameDish(m) && m.recipe.templateId !== prevTemplate,
      (m) => !picked.includes(m) && m.recipe.templateId !== prevTemplate,
      (m) => !picked.includes(m),
      () => true,
    ];
    const fresh = (m: MenuItem) => m.recipe.items.filter((x) => !i.book[x.ingredientId]!.pantry && !have.has(x.ingredientId)).length;
    const pool = levels.map((f) => ranked.filter((m) => m.recipe.id !== i.previousDinner && f(m))).find((l) => l.length) ?? ranked;
    const best = pool
      .map((m) => ({ m, s: m.score + 0.15 * fresh(m) }))
      .sort((a, b) => a.s - b.s || a.m.recipe.id.localeCompare(b.m.recipe.id))[0]!.m;
    picked.push(best);
    byTemplate[best.recipe.templateId] = (byTemplate[best.recipe.templateId] ?? 0) + 1;
    const pr = best.recipe.choices.protein ?? '';
    byProtein[pr] = (byProtein[pr] ?? 0) + 1;
    best.recipe.items.forEach((x) => have.add(x.ingredientId));
  }
  const recipes: Record<string, GeneratedRecipe> = Object.fromEntries(picked.map((m) => [m.recipe.id, m.recipe]));
  const dinners = picked.slice(0, 7).map((m) => m.recipe.id);
  const previous = i.previousDinner && !fresh2 ? fromId(i.previousDinner, i.templates, i.book) : null;
  if (previous) recipes[previous.id] = previous;
  // Cook once, eat twice: lunch is yesterday's dinner. Fresh every day: seven more dishes.
  const lunches = i.mealsPerDay < 2 ? [] : fresh2 ? picked.slice(7).map((m) => m.recipe.id) : [previous?.id ?? dinners[0]!, ...dinners.slice(0, 6)];
  let breakfasts: string[] = [];
  if (i.mealsPerDay === 3) {
    let b = rankDishes(i, 'breakfast', costWeight).slice(0, 2).map((m) => m.recipe);
    // No breakfast template fits (e.g. vegetarian, no gluten, no tofu): a savoury breakfast from the mains not eaten this week.
    if (!b.length) b = ranked.filter((m) => !dinners.includes(m.recipe.id)).slice(0, 2).map((m) => m.recipe);
    b.forEach((r) => (recipes[r.id] = r));
    breakfasts = Array.from({ length: 7 }, (_, d) => b[d % b.length]!.id); // DEFAULT: two breakfasts alternating
  }
  const t = mealTargets(i.day, i.mealsPerDay);
  const portions: Portion[] = [];
  for (let d = 0; d < 7; d++) {
    if (breakfasts[d]) portions.push(portion(recipes[breakfasts[d]!]!, i.book, t[0]!));
    if (lunches[d]) portions.push(portion(recipes[lunches[d]!]!, i.book, t[t.length - 2]!));
    portions.push(portion(recipes[dinners[d]!]!, i.book, t[t.length - 1]!));
  }
  const eur = basket(portions, i.book, i.people ?? 1).totalEur;
  const under = eur <= i.budgetEur;
  return {
    dinners, lunches, breakfasts, recipes, basketEur: eur, underBudget: under,
    reason: under ? `€${eur.toFixed(2)} for the week, under your €${i.budgetEur} budget.` : `€${eur.toFixed(2)}: over your €${i.budgetEur} budget even with the cheapest dishes. Raise the budget or allow more ingredients.`,
  };
}

