// Owned by plan. Real shop products as engine ingredients: pack size from the shop's packaging text, nutrition checks,
// and Open Food Facts data mapped to our allergens and diets. Used by the Claude flow (Claude picks products in the
// Carrefour MCP, the API checks them here) and by the fallback catalog (catalog.ts).
import type { Animal, Diet } from './types';

/** Per 100 g, as printed on the pack. Carbs exclude fibre (EU labels). */
export interface Nutrition { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG?: number }

/** DEFAULT: an egg weighs 60 g (French "moyen" 53–63 g). Liquids count 1 ml = 1 g unless the product gives packG. */
export const EGG_G = 60;
const UNIT_G: Record<string, number> = { kg: 1000, g: 1, l: 1000, cl: 10, ml: 1 };

/**
 * Grams in one pack, from the shop's packaging text, e.g. "la barquette de 720g" → 720, "les 2 sachets de 125 g" → 250,
 * "4 x 120 g" → 480, "la boite de 200 g net égoutté 130 g" → 130 (drained), "le lot de 20 œufs" → 1200, "le kilo" → 1000,
 * "la bouteille d'1L" → 1000. null when the text gives no weight ("la pièce", "le sachet de 5 fruits"): the caller then
 * needs packG from elsewhere.
 */
export function parsePackG(packaging: string): number | null {
  const s = packaging.toLowerCase().replace(/ /g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/d['’]\s*1/g, 'de 1').replace(/\ble kilo\b/g, '1 kg');
  const qty = [...s.matchAll(/(\d+(?:\.\d+)?)\s*(kg|g|cl|ml|l)\b/g)].map((m) => ({ g: Number(m[1]) * UNIT_G[m[2]!]!, at: m.index! }));
  if (!qty.length) {
    const eggs = s.match(/(\d+)\s*(?:œufs|oeufs)/);
    return eggs ? Number(eggs[1]) * EGG_G : null;
  }
  // Canned food: the drained weight is what goes in the recipe.
  const drained = s.search(/égoutt|egoutt/);
  if (drained >= 0) {
    const after = qty.filter((q) => q.at > drained);
    if (after.length) return Math.round(after[after.length - 1]!.g);
  }
  // "de 4 - 400g", "20 tranches - 500g": the last weight is the total.
  if (qty.length > 1) return Math.round(qty[qty.length - 1]!.g);
  const q = qty[0]!.g;
  const multi = s.match(/(\d+)\s*x\s*\d/) ?? s.match(/\b(?:les|lot de)\s+(\d+)\s+[a-zéèû]+\s+de\s+\d/);
  return Math.round(multi ? Number(multi[1]) * q : q);
}

/**
 * Why a nutrition label can't be right, or null if it can. kcal must match the macros (4 kcal/g protein and carbs,
 * 9 fat, 2 fibre) within 15 % or 15 kcal (DEFAULT: labels round, and polyols or alcohol are rare in our foods), and
 * the macros can't weigh more than 100 g. Catches the usual Open Food Facts errors (a 0 kcal, per-portion values).
 */
export function nutritionProblem(n: Nutrition): string | null {
  const vals = [n.kcal, n.proteinG, n.fatG, n.carbsG, n.fibreG ?? 0];
  if (vals.some((v) => !Number.isFinite(v) || v < 0)) return 'a value is missing or negative';
  if (n.proteinG + n.fatG + n.carbsG + (n.fibreG ?? 0) > 101) return 'the macros add up to more than 100 g per 100 g';
  const est = 4 * n.proteinG + 4 * n.carbsG + 9 * n.fatG + 2 * (n.fibreG ?? 0);
  if (Math.abs(n.kcal - est) > Math.max(15, 0.15 * Math.max(n.kcal, est)))
    return `${Math.round(n.kcal)} kcal doesn't match the macros (about ${Math.round(est)} kcal)`;
  return null;
}

/** Open Food Facts allergen tags → the allergen names onboarding uses. */
export const OFF_ALLERGENS: Record<string, string> = {
  'en:gluten': 'Gluten', 'en:milk': 'Milk', 'en:eggs': 'Eggs', 'en:fish': 'Fish', 'en:crustaceans': 'Crustaceans', 'en:molluscs': 'Molluscs',
  'en:soybeans': 'Soya', 'en:nuts': 'Nuts', 'en:peanuts': 'Peanuts', 'en:sesame-seeds': 'Sesame', 'en:celery': 'Celery', 'en:mustard': 'Mustard',
  'en:sulphur-dioxide-and-sulphites': 'Sulphites', 'en:lupin': 'Lupin',
};

/** The fields we read from `GET https://world.openfoodfacts.org/api/v2/product/{ean}`. */
export interface OffProduct {
  product_name?: string; brands?: string; quantity?: string;
  nutriments?: Record<string, number | string | undefined>;
  allergens_tags?: string[]; ingredients_analysis_tags?: string[];
}
export interface OffFacts { nutrition: Nutrition | null; problem: string | null; allergens: string[]; nonVegan: boolean; nonVegetarian: boolean }

/** Maps an Open Food Facts product. `nutrition` is null when OFF has no per-100 g values or they fail nutritionProblem. */
export function fromOff(p: OffProduct): OffFacts {
  const v = (k: string) => { const x = p.nutriments?.[`${k}_100g`]; return x === undefined || x === '' ? undefined : Number(x); };
  const raw = { kcal: v('energy-kcal'), proteinG: v('proteins'), fatG: v('fat'), carbsG: v('carbohydrates'), fibreG: v('fiber') };
  let nutrition: Nutrition | null = null, problem: string | null = 'no nutrition values on Open Food Facts';
  if (raw.kcal !== undefined && raw.proteinG !== undefined && raw.fatG !== undefined && raw.carbsG !== undefined) {
    const n: Nutrition = { kcal: raw.kcal, proteinG: raw.proteinG, fatG: raw.fatG, carbsG: raw.carbsG, ...(raw.fibreG !== undefined ? { fibreG: raw.fibreG } : {}) };
    problem = nutritionProblem(n);
    nutrition = problem ? null : n;
    if (problem) problem = `Open Food Facts values look wrong: ${problem}`;
  }
  const tags = p.ingredients_analysis_tags ?? [];
  return {
    nutrition, problem,
    allergens: [...new Set((p.allergens_tags ?? []).map((t) => OFF_ALLERGENS[t]).filter((a): a is string => !!a))],
    nonVegan: tags.includes('en:non-vegan'), nonVegetarian: tags.includes('en:non-vegetarian'),
  };
}

/** When Open Food Facts contradicts the `animal` Claude gave (null = plant) for this user's diet. */
export function offDietConflict(animal: Animal | undefined, off: Pick<OffFacts, 'nonVegan' | 'nonVegetarian'>, diet: Diet): string | null {
  if (diet === 'vegan' && off.nonVegan && !animal) return "Open Food Facts lists it as not vegan";
  if ((diet === 'vegan' || diet === 'vegetarian') && off.nonVegetarian && (!animal || animal === 'egg' || animal === 'dairy'))
    return 'Open Food Facts lists it as not vegetarian';
  return null;
}
