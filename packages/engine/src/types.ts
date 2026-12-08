// Owned by plan. Inputs and outputs of the engine: plain data, no database, no framework.
export type Sex = 'm' | 'f';
export type Job = 'desk' | 'stand' | 'phys';
export type Goal = 'lose' | 'muscle' | 'fit' | 'unsure';

export interface Body { sex: Sex; age: number; heightCm: number; weightKg: number }

export type Diet = 'omnivore' | 'pescatarian' | 'vegetarian' | 'vegan' | 'halal';
/** What an animal ingredient is, for diets. No `animal` = plant. */
export type Animal = 'meat' | 'pork' | 'poultry' | 'fish' | 'shellfish' | 'egg' | 'dairy';
export type IngredientKind = 'protein' | 'carb' | 'veg' | 'fruit' | 'fat' | 'sauce';

/**
 * A product the user buys, per 100 g as sold (raw, dry or drained), plus how it is sold. `pantry` items (oil, sauces)
 * count as one pack a week. A shop product has its EAN, the shop's packaging text, and where its nutrition comes from.
 */
export interface Ingredient {
  id: string; name: string; kcal: number; proteinG: number; fatG: number; carbsG: number; packG: number; packEur: number;
  pantry?: boolean; allergens?: string[]; fibreG?: number;
  ean?: string; brand?: string; packaging?: string;
  /** openfoodfacts = the product's own label; claude = read from the pack by the user's Claude; reference = generic table (fresh produce). */
  nutritionSource?: 'openfoodfacts' | 'claude' | 'reference';
  kind?: IngredientKind; animal?: Animal;
  /** Short name used in recipe names, e.g. "chicken", "lentil" ("Lentil curry"). */
  label?: string;
  /** Name used in subtitles and steps when it differs from the label, e.g. "lentils" ("Add the lentils"). */
  noun?: string;
  /** How to cook it, used in generated steps, e.g. "simmer in salted water for 12 minutes". */
  cook?: string;
}
/** p = protein source (scaled to hit protein), c = carb source (scaled to fill kcal), v = fixed. */
export type Role = 'p' | 'c' | 'v';
export interface Recipe { id: string; name: string; minutes: number; items: { ingredientId: string; grams: number; role: Role }[] }
export type IngredientBook = Record<string, Ingredient>;

/** A slot of a recipe template: one ingredient picked from `options`, at `grams` before sizing. */
export interface Slot { key: string; role: Role; grams: number; options: string[] }
/**
 * A dish shape written once by the team ("bowl", "curry"…). The generator fills the slots with ingredients that fit
 * the user. `name` uses {slot} for the ingredient's label; `subtitle` and `steps` use its noun, and {slot.cook} for how to cook it.
 */
export interface RecipeTemplate {
  id: string; meal: 'main' | 'breakfast'; name: string; subtitle: string; minutes: number; difficulty: 'Easy' | 'Medium';
  slots: Slot[]; fixed: { ingredientId: string; grams: number; role: Role }[]; steps: string[]; utensils: string[];
}
export type RecipeTag = 'quick' | 'vegan' | 'veggie' | 'pescatarian' | 'high_protein';
/** One dish made from a template. Its id is the template and the choices, so the same dish has the same id for everyone. */
export interface GeneratedRecipe extends Recipe {
  templateId: string; meal: 'main' | 'breakfast'; subtitle: string; difficulty: 'Easy' | 'Medium';
  choices: Record<string, string>; steps: string[]; utensils: string[]; tags: RecipeTag[];
}
/** What the user eats: from onboarding and context notes. */
export interface FoodPrefs { diet: Diet; allergens: string[]; dislikes: string[]; maxMinutes: number }
