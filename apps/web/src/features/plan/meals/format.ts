// Owned by plan. Small pure helpers for My meals (tested in format.test.ts).
import type { MealSlot } from '@stepzero/contracts';

export const SLOT_LABEL: Record<MealSlot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
export const eur = (n: number) => `€${n.toFixed(2)}`;
export const kcal = (n: number) => Math.round(n).toLocaleString('en-US');
/** 1250 → "1.3 kg", 400 → "400 g"; oil in ml. */
export const qty = (g: number, ml = false) => (g >= 1000 ? `${(g / 1000).toFixed(1)} ${ml ? 'l' : 'kg'}` : `${g} ${ml ? 'ml' : 'g'}`);
/** "4 meals from 3 recipes", with the cooking style. */
export function basketLine(b: { meals: number; recipes: number; ingredients: number; people: number }, batchCook: boolean) {
  const who = b.people > 1 ? `, for ${b.people.toString().replace(/\.0$/, '')} portions of each` : '';
  return `${b.meals} meals from ${b.recipes} recipes and ${b.ingredients} ingredients${who}${batchCook ? ', cooked in batches so nothing is wasted' : ''}.`;
}
/** The prompt to paste in Claude. */
export const PLAN_PROMPT = 'Plan my Stepzero meals for next week.';
/** Bold the times, temperatures and volumes in a recipe step. */
export function stepParts(step: string): { text: string; bold: boolean }[] {
  return step.split(/(\d+(?:–\d+)? ?(?:minutes|min|°C|ml|g))/g).filter(Boolean).map((t) => ({ text: t, bold: /^\d/.test(t) }));
}

/** The photo of a dish: one per template and protein (`bowl:chicken+rice+broccoli` → `bowl-chicken`). Null for recipes that aren't ours. */
export const mealImage = (recipeId: string) => {
  const m = /^([a-z_]+):([a-z_]+)\+/.exec(recipeId);
  return m ? `/img/meals/${m[1]}-${m[2]}.jpg` : null;
};
