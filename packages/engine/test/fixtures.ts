// Prototype data (docs/prototype/index.html: ING and R), as engine inputs. Test fixtures only.
import type { IngredientBook, Recipe } from '../src';

export const BOOK: IngredientBook = {
  chicken: { id: 'chicken', name: 'Chicken breast', kcal: 110, proteinG: 23, fatG: 1.5, carbsG: 0, packG: 1000, packEur: 10.9 },
  rice: { id: 'rice', name: 'Basmati rice', kcal: 350, proteinG: 8, fatG: 1, carbsG: 77, packG: 1000, packEur: 2.6 },
  broccoli: { id: 'broccoli', name: 'Broccoli', kcal: 34, proteinG: 2.8, fatG: .4, carbsG: 7, packG: 1000, packEur: 2.2 },
  oil: { id: 'oil', name: 'Olive oil', kcal: 884, proteinG: 0, fatG: 100, carbsG: 0, packG: 500, packEur: 6.5, pantry: true },
  beef: { id: 'beef', name: 'Lean minced beef', kcal: 125, proteinG: 21, fatG: 5, carbsG: 0, packG: 500, packEur: 6.8 },
  pasta: { id: 'pasta', name: 'Wholewheat penne', kcal: 350, proteinG: 13, fatG: 2.5, carbsG: 64, packG: 500, packEur: 1.2 },
  tomato: { id: 'tomato', name: 'Crushed tomatoes', kcal: 24, proteinG: 1.2, fatG: .2, carbsG: 4, packG: 400, packEur: .85 },
  onion: { id: 'onion', name: 'Red onion', kcal: 40, proteinG: 1.1, fatG: .1, carbsG: 9, packG: 1000, packEur: 1.6 },
  lentils: { id: 'lentils', name: 'Red lentils', kcal: 340, proteinG: 24, fatG: 1.5, carbsG: 55, packG: 500, packEur: 2.1 },
  spinach: { id: 'spinach', name: 'Spinach', kcal: 23, proteinG: 2.9, fatG: .4, carbsG: 3.6, packG: 1000, packEur: 2.9 },
  eggs: { id: 'eggs', name: 'Eggs', kcal: 143, proteinG: 12.6, fatG: 9.5, carbsG: .7, packG: 720, packEur: 3.4 },
  pepper: { id: 'pepper', name: 'Bell peppers', kcal: 31, proteinG: 1, fatG: .3, carbsG: 6, packG: 500, packEur: 2.5 },
  feta: { id: 'feta', name: 'Feta', kcal: 265, proteinG: 14, fatG: 21, carbsG: 4, packG: 200, packEur: 2.4 },
  bread: { id: 'bread', name: 'Wholemeal bread', kcal: 250, proteinG: 9, fatG: 3.5, carbsG: 45, packG: 500, packEur: 1.9 },
  salmon: { id: 'salmon', name: 'Salmon fillet', kcal: 208, proteinG: 20, fatG: 13, carbsG: 0, packG: 250, packEur: 6.9 },
  sweet: { id: 'sweet', name: 'Sweet potato', kcal: 86, proteinG: 1.6, fatG: .1, carbsG: 20, packG: 1000, packEur: 2.9 },
  zucchini: { id: 'zucchini', name: 'Courgette', kcal: 17, proteinG: 1.2, fatG: .3, carbsG: 3, packG: 1000, packEur: 2.6 },
  skyr: { id: 'skyr', name: 'Skyr', kcal: 63, proteinG: 11, fatG: .2, carbsG: 4, packG: 450, packEur: 2.3 },
  oats: { id: 'oats', name: 'Rolled oats', kcal: 370, proteinG: 13, fatG: 7, carbsG: 60, packG: 1000, packEur: 1.8 },
  banana: { id: 'banana', name: 'Banana', kcal: 89, proteinG: 1.1, fatG: .3, carbsG: 23, packG: 1000, packEur: 1.9 },
};

export const RECIPES: Recipe[] = [
  { id: 'bowl', name: 'Chicken & rice bowl', minutes: 30, items: [{ ingredientId: 'chicken', grams: 200, role: 'p' }, { ingredientId: 'rice', grams: 90, role: 'c' }, { ingredientId: 'broccoli', grams: 200, role: 'v' }, { ingredientId: 'oil', grams: 10, role: 'v' }] },
  { id: 'bolo', name: 'Penne bolognese', minutes: 25, items: [{ ingredientId: 'beef', grams: 180, role: 'p' }, { ingredientId: 'pasta', grams: 90, role: 'c' }, { ingredientId: 'tomato', grams: 200, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }] },
  { id: 'dal', name: 'Red lentil dal', minutes: 30, items: [{ ingredientId: 'lentils', grams: 90, role: 'p' }, { ingredientId: 'rice', grams: 60, role: 'c' }, { ingredientId: 'spinach', grams: 150, role: 'v' }, { ingredientId: 'tomato', grams: 150, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }] },
  { id: 'shak', name: 'Shakshuka', minutes: 25, items: [{ ingredientId: 'eggs', grams: 180, role: 'p' }, { ingredientId: 'bread', grams: 90, role: 'c' }, { ingredientId: 'pepper', grams: 150, role: 'v' }, { ingredientId: 'tomato', grams: 200, role: 'v' }, { ingredientId: 'onion', grams: 50, role: 'v' }, { ingredientId: 'feta', grams: 30, role: 'v' }, { ingredientId: 'oil', grams: 6, role: 'v' }] },
  { id: 'salmon', name: 'Salmon traybake', minutes: 35, items: [{ ingredientId: 'salmon', grams: 150, role: 'p' }, { ingredientId: 'sweet', grams: 250, role: 'c' }, { ingredientId: 'zucchini', grams: 200, role: 'v' }, { ingredientId: 'oil', grams: 6, role: 'v' }] },
  { id: 'fajita', name: 'Chicken fajita skillet', minutes: 25, items: [{ ingredientId: 'chicken', grams: 180, role: 'p' }, { ingredientId: 'rice', grams: 80, role: 'c' }, { ingredientId: 'pepper', grams: 150, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }] },
  { id: 'chili', name: 'Beef & sweet potato chili', minutes: 35, items: [{ ingredientId: 'beef', grams: 160, role: 'p' }, { ingredientId: 'sweet', grams: 200, role: 'c' }, { ingredientId: 'lentils', grams: 30, role: 'c' }, { ingredientId: 'tomato', grams: 200, role: 'v' }, { ingredientId: 'pepper', grams: 100, role: 'v' }, { ingredientId: 'onion', grams: 50, role: 'v' }] },
  { id: 'oats', name: 'Overnight oats', minutes: 5, items: [{ ingredientId: 'skyr', grams: 200, role: 'p' }, { ingredientId: 'oats', grams: 60, role: 'c' }, { ingredientId: 'banana', grams: 100, role: 'v' }] },
];
