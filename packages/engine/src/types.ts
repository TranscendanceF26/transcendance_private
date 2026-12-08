// Owned by plan. Inputs and outputs of the engine: plain data, no database, no framework.
export type Sex = 'm' | 'f';
export type Job = 'desk' | 'stand' | 'phys';
export type Goal = 'lose' | 'muscle' | 'fit' | 'unsure';

export interface Body { sex: Sex; age: number; heightCm: number; weightKg: number }

/** Per 100 g, plus how it is sold. `pantry` items (oil, spices) count as one pack a week. */
export interface Ingredient { id: string; name: string; kcal: number; proteinG: number; fatG: number; carbsG: number; packG: number; packEur: number; pantry?: boolean; allergens?: string[] }
/** p = protein source (scaled to hit protein), c = carb source (scaled to fill kcal), v = fixed. */
export type Role = 'p' | 'c' | 'v';
export interface Recipe { id: string; name: string; minutes: number; items: { ingredientId: string; grams: number; role: Role }[]; diet?: ('vegetarian' | 'vegan' | 'pescatarian' | 'halal')[] }
export type IngredientBook = Record<string, Ingredient>;
