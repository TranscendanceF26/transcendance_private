// Owned by plan. The starter food catalog: ingredients with their tags and the recipe templates the generator fills.
// The API seeds the database from this file; after that, the database is the source (the team adds templates there).
// Nutrition per 100 g, raw or dry (CIQUAL / USDA ballpark). Prices: estimated French supermarket prices, Dec 2026.
// The prototype's 8 recipes are combinations of these templates (bolognese = pasta + beef + penne, dal = curry + lentils + rice…).
import type { Ingredient, IngredientBook, RecipeTemplate } from './types';

const I = (id: string, name: string, label: string, kind: Ingredient['kind'], m: [number, number, number, number], packG: number, packEur: number, extra: Partial<Ingredient> = {}): Ingredient =>
  ({ id, name, label, kind, kcal: m[0], proteinG: m[1], fatG: m[2], carbsG: m[3], packG, packEur, ...extra });

export const INGREDIENTS: Ingredient[] = [
  // Protein sources
  I('chicken', 'Chicken breast', 'chicken', 'protein', [110, 23, 1.5, 0], 1000, 10.9, { animal: 'poultry', cook: 'sear in a hot pan, 6–7 minutes, until cooked through' }),
  I('chicken_thigh', 'Chicken thigh, skinless', 'chicken thigh', 'protein', [150, 19, 8, 0], 1000, 9.5, { animal: 'poultry', cook: 'brown in a hot pan, 8–10 minutes' }),
  I('beef', 'Lean minced beef 5%', 'beef', 'protein', [125, 21, 5, 0], 500, 6.8, { animal: 'meat', cook: 'brown and break up in a hot pan, 5 minutes' }),
  I('beef_strips', 'Beef strips', 'beef', 'protein', [130, 22, 4.5, 0], 400, 8.5, { animal: 'meat', cook: 'sear on very high heat, 2–3 minutes' }),
  I('pork', 'Pork tenderloin', 'pork', 'protein', [120, 21, 3.5, 0], 500, 6.5, { animal: 'pork', cook: 'slice thin and sear on high heat, 4 minutes' }),
  I('salmon', 'Salmon fillet', 'salmon', 'protein', [208, 20, 13, 0], 250, 6.9, { animal: 'fish', allergens: ['Fish'], cook: 'roast skin down at 200 °C, 12 minutes' }),
  I('cod', 'Cod fillet', 'cod', 'protein', [82, 18, 0.7, 0], 400, 7.9, { animal: 'fish', allergens: ['Fish'], cook: 'roast at 200 °C, 10–12 minutes' }),
  I('tuna', 'Tuna in water, drained', 'tuna', 'protein', [110, 25, 1, 0], 140, 1.9, { animal: 'fish', allergens: ['Fish'], cook: 'drain and flake' }),
  I('prawns', 'Prawns, peeled', 'prawn', 'protein', [70, 16, 0.8, 0], 300, 6.5, { noun: 'prawns', animal: 'shellfish', allergens: ['Crustaceans'], cook: 'cook in a hot pan until pink, 3 minutes' }),
  I('eggs', 'Eggs', 'egg', 'protein', [143, 12.6, 9.5, 0.7], 720, 3.4, { noun: 'eggs', animal: 'egg', allergens: ['Eggs'], cook: 'crack in and cook until the whites set, 6–8 minutes' }),
  I('tofu', 'Firm tofu', 'tofu', 'protein', [145, 15, 8.7, 2], 400, 2.9, { allergens: ['Soya'], cook: 'press dry, cube and crisp in a hot pan, 8 minutes' }),
  I('lentils', 'Red lentils', 'lentil', 'protein', [340, 24, 1.5, 55], 500, 2.1, { noun: 'lentils', cook: 'rinse, then simmer in 3 times their volume of water, 15 minutes' }),
  I('chickpeas', 'Chickpeas, drained', 'chickpea', 'protein', [120, 7, 2.5, 17], 265, 0.9, { noun: 'chickpeas', cook: 'drain and rinse' }),
  I('black_beans', 'Black beans, drained', 'black bean', 'protein', [91, 6, 0.5, 15], 250, 0.9, { noun: 'black beans', cook: 'drain and rinse' }),
  I('halloumi', 'Halloumi', 'halloumi', 'protein', [320, 21, 26, 2], 250, 3.5, { animal: 'dairy', allergens: ['Milk'], cook: 'slice and grill in a dry pan, 2 minutes a side' }),
  I('skyr', 'Skyr', 'skyr', 'protein', [63, 11, 0.2, 4], 450, 2.3, { animal: 'dairy', allergens: ['Milk'] }),
  // Carb sources
  I('rice', 'Basmati rice', 'rice', 'carb', [350, 8, 1, 77], 1000, 2.6, { cook: 'simmer in salted water for 12 minutes' }),
  I('quinoa', 'Quinoa', 'quinoa', 'carb', [368, 14, 6, 64], 500, 3.9, { cook: 'rinse, then simmer for 15 minutes' }),
  I('couscous', 'Couscous', 'couscous', 'carb', [360, 12, 1.5, 72], 500, 1.5, { allergens: ['Gluten'], cook: 'cover with the same volume of boiling water, 5 minutes, then fluff' }),
  I('pasta', 'Wholewheat penne', 'penne', 'carb', [350, 13, 2.5, 64], 500, 1.2, { allergens: ['Gluten'], cook: 'boil in salted water for 10 minutes' }),
  I('spaghetti', 'Spaghetti', 'spaghetti', 'carb', [355, 12, 1.5, 71], 500, 1.0, { allergens: ['Gluten'], cook: 'boil in salted water for 9 minutes' }),
  I('rice_noodles', 'Rice noodles', 'noodles', 'carb', [360, 6, 0.5, 80], 400, 2.2, { cook: 'soak in boiling water for 5 minutes, then drain' }),
  I('potatoes', 'Potatoes', 'potato', 'carb', [77, 2, 0.1, 17], 2500, 2.5, { noun: 'potatoes', cook: 'cut in wedges and roast at 200 °C for 30 minutes' }),
  I('sweet', 'Sweet potato', 'sweet potato', 'carb', [86, 1.6, 0.1, 20], 1000, 2.9, { cook: 'cube and roast at 200 °C for 25 minutes' }),
  I('bread', 'Wholemeal bread', 'bread', 'carb', [250, 9, 3.5, 45], 500, 1.9, { allergens: ['Gluten'], cook: 'toast' }),
  I('tortillas', 'Wholewheat tortillas', 'tortilla', 'carb', [300, 8.5, 7, 50], 370, 1.9, { noun: 'tortillas', allergens: ['Gluten'], cook: 'warm in a dry pan, 20 seconds a side' }),
  I('oats', 'Rolled oats', 'oats', 'carb', [370, 13, 7, 60], 1000, 1.8, { allergens: ['Gluten'] }),
  I('gf_oats', 'Gluten-free oats', 'oats', 'carb', [375, 13, 7, 60], 500, 3.2),
  I('gf_bread', 'Gluten-free bread', 'bread', 'carb', [250, 4, 5, 46], 300, 3.5, { cook: 'toast' }),
  // Vegetables and fruit
  I('broccoli', 'Broccoli', 'broccoli', 'veg', [34, 2.8, 0.4, 7], 1000, 2.2, { cook: 'roast at 200 °C, 15 minutes' }),
  I('green_beans', 'Green beans, frozen', 'green beans', 'veg', [31, 1.8, 0.2, 7], 1000, 2.4, { cook: 'steam or boil, 6 minutes' }),
  I('courgette', 'Courgette', 'courgette', 'veg', [17, 1.2, 0.3, 3], 1000, 2.6, { cook: 'slice and sauté, 5 minutes' }),
  I('pepper', 'Bell peppers', 'pepper', 'veg', [31, 1, 0.3, 6], 500, 2.5, { noun: 'peppers', cook: 'slice and sauté, 5 minutes' }),
  I('spinach', 'Spinach', 'spinach', 'veg', [23, 2.9, 0.4, 3.6], 1000, 2.9, { cook: 'stir in until wilted, 1 minute' }),
  I('mushrooms', 'Mushrooms', 'mushroom', 'veg', [22, 3.1, 0.3, 3.3], 500, 2.2, { noun: 'mushrooms', cook: 'slice and sauté until golden, 6 minutes' }),
  I('carrots', 'Carrots', 'carrot', 'veg', [41, 0.9, 0.2, 10], 1000, 1.3, { noun: 'carrots', cook: 'cut in thin sticks and stir-fry, 4 minutes' }),
  I('peas', 'Garden peas, frozen', 'pea', 'veg', [81, 5.4, 0.4, 14], 1000, 2.2, { noun: 'peas', cook: 'add for the last 3 minutes' }),
  I('cherry_tomatoes', 'Cherry tomatoes', 'cherry tomato', 'veg', [18, 0.9, 0.2, 3.9], 250, 1.9, { noun: 'cherry tomatoes', cook: 'halve' }),
  I('cucumber', 'Cucumber', 'cucumber', 'veg', [15, 0.7, 0.1, 3.6], 300, 0.8, { cook: 'dice' }),
  I('tomato', 'Crushed tomatoes', 'tomato', 'veg', [24, 1.2, 0.2, 4], 400, 0.85, { noun: 'tomatoes' }),
  I('onion', 'Red onion', 'onion', 'veg', [40, 1.1, 0.1, 9], 1000, 1.6),
  I('banana', 'Banana', 'banana', 'fruit', [89, 1.1, 0.3, 23], 1000, 1.9),
  I('berries', 'Mixed berries, frozen', 'berries', 'fruit', [50, 1, 0.3, 11], 500, 3.5),
  // Fats and sauces (fixed items, not scaled)
  I('oil', 'Olive oil', 'olive oil', 'fat', [884, 0, 100, 0], 500, 6.5, { pantry: true }),
  I('coconut', 'Light coconut milk', 'coconut milk', 'sauce', [70, 0.7, 6.5, 2.5], 400, 1.6),
  I('soy', 'Soy sauce', 'soy sauce', 'sauce', [53, 8, 0.6, 5], 250, 2.5, { pantry: true, allergens: ['Soya', 'Gluten'] }),
  I('honey', 'Honey', 'honey', 'sauce', [304, 0.3, 0, 82], 250, 3.5, { pantry: true }),
  I('peanut_butter', 'Peanut butter', 'peanut butter', 'fat', [600, 25, 50, 15], 350, 2.9, { pantry: true, allergens: ['Peanuts'] }),
  I('pesto', 'Basil pesto', 'pesto', 'sauce', [450, 5, 45, 6], 190, 2.5, { animal: 'dairy', allergens: ['Milk', 'Nuts'] }),
  I('feta', 'Feta', 'feta', 'fat', [265, 14, 21, 4], 200, 2.4, { animal: 'dairy', allergens: ['Milk'] }),
];
export const CATALOG_BOOK: IngredientBook = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

export const TEMPLATES: RecipeTemplate[] = [
  {
    id: 'bowl', meal: 'main', name: '{protein} & {carb} bowl', subtitle: 'with roasted {veg}', minutes: 30, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 180, options: ['chicken', 'chicken_thigh', 'beef_strips', 'salmon', 'tofu', 'prawns', 'halloumi'] },
      { key: 'carb', role: 'c', grams: 80, options: ['rice', 'quinoa', 'couscous', 'sweet'] },
      { key: 'veg', role: 'v', grams: 200, options: ['broccoli', 'green_beans', 'courgette', 'pepper'] },
    ],
    fixed: [{ ingredientId: 'oil', grams: 10, role: 'v' }, { ingredientId: 'soy', grams: 10, role: 'v' }],
    steps: ['Heat the oven to 200 °C. Cook the {carb}: {carb.cook}.', 'Toss the {veg} with half the oil, salt and pepper; {veg.cook}.', 'Season the {protein}, then {protein.cook} in the rest of the oil.', 'Fill the bowl: {carb}, {veg}, {protein}. Finish with the soy sauce.'],
    utensils: ['Oven tray', 'Frying pan', 'Saucepan'],
  },
  {
    id: 'pasta', meal: 'main', name: '{protein} {carb} in tomato sauce', subtitle: 'with {veg} and red onion', minutes: 25, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 170, options: ['beef', 'chicken', 'tuna', 'lentils', 'chickpeas'] },
      { key: 'carb', role: 'c', grams: 90, options: ['pasta', 'spaghetti'] },
      { key: 'veg', role: 'v', grams: 120, options: ['courgette', 'mushrooms', 'spinach', 'pepper'] },
    ],
    fixed: [{ ingredientId: 'tomato', grams: 200, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }],
    steps: ['Put a pot of salted water on to boil. Chop the onion and soften it in the oil, 4 minutes.', 'Add the {protein}: {protein.cook}.', 'Add the {veg} ({veg.cook}), then the tomatoes with salt and oregano; simmer 10 minutes.', 'Meanwhile, cook the {carb}: {carb.cook}. Drain and toss with the sauce.'],
    utensils: ['Large pot', 'Frying pan'],
  },
  {
    id: 'curry', meal: 'main', name: '{protein} curry', subtitle: 'with {veg} and {carb}', minutes: 30, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['chicken_thigh', 'chickpeas', 'lentils', 'prawns', 'tofu'] },
      { key: 'carb', role: 'c', grams: 70, options: ['rice', 'quinoa'] },
      { key: 'veg', role: 'v', grams: 150, options: ['spinach', 'pepper', 'green_beans', 'peas'] },
    ],
    fixed: [{ ingredientId: 'coconut', grams: 100, role: 'v' }, { ingredientId: 'tomato', grams: 150, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }],
    steps: ['Soften the onion in the oil with 2 tsp curry powder and 1 tsp cumin, 4 minutes.', 'Add the {protein}: {protein.cook}.', 'Pour in the tomatoes and coconut milk; simmer 12 minutes. Add the {veg}: {veg.cook}.', 'Meanwhile, cook the {carb}: {carb.cook}. Serve the curry over the {carb}.'],
    utensils: ['Casserole', 'Saucepan'],
  },
  {
    id: 'stirfry', meal: 'main', name: '{protein} stir-fry', subtitle: 'with {veg} and {carb}', minutes: 20, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 170, options: ['chicken', 'beef_strips', 'pork', 'prawns', 'tofu'] },
      { key: 'carb', role: 'c', grams: 80, options: ['rice_noodles', 'rice'] },
      { key: 'veg', role: 'v', grams: 200, options: ['pepper', 'broccoli', 'carrots', 'mushrooms'] },
    ],
    fixed: [{ ingredientId: 'soy', grams: 20, role: 'v' }, { ingredientId: 'honey', grams: 10, role: 'v' }, { ingredientId: 'oil', grams: 10, role: 'v' }],
    steps: ['Cook the {carb}: {carb.cook}. Mix the soy sauce and honey with 2 tbsp water.', 'Heat the oil in a wok until smoking. Add the {protein}: {protein.cook}. Set aside.', 'Stir-fry the {veg}, 4 minutes, with a grated garlic clove.', 'Return the {protein}, pour in the sauce, toss with the {carb} for 1 minute.'],
    utensils: ['Wok', 'Saucepan'],
  },
  {
    id: 'traybake', meal: 'main', name: '{protein} traybake', subtitle: 'with {carb} and {veg}', minutes: 35, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 170, options: ['salmon', 'cod', 'chicken_thigh', 'halloumi', 'chickpeas'] },
      { key: 'carb', role: 'c', grams: 300, options: ['potatoes', 'sweet'] },
      { key: 'veg', role: 'v', grams: 200, options: ['courgette', 'pepper', 'green_beans', 'cherry_tomatoes'] },
    ],
    fixed: [{ ingredientId: 'oil', grams: 10, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }],
    steps: ['Heat the oven to 200 °C. Toss the {carb} with half the oil, salt and paprika: {carb.cook}.', 'After 15 minutes add the {veg} and the onion in wedges.', 'Add the {protein} for the end: {protein.cook}.', 'Drizzle with the rest of the oil and a squeeze of lemon.'],
    utensils: ['Oven tray'],
  },
  {
    id: 'fajitas', meal: 'main', name: '{protein} fajitas', subtitle: 'with peppers and {veg}', minutes: 20, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 170, options: ['chicken', 'beef_strips', 'black_beans', 'prawns', 'halloumi'] },
      { key: 'carb', role: 'c', grams: 120, options: ['tortillas'] },
      { key: 'veg', role: 'v', grams: 100, options: ['cherry_tomatoes', 'cucumber', 'mushrooms'] },
    ],
    fixed: [{ ingredientId: 'pepper', grams: 150, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }],
    steps: ['Slice the peppers and onion; cook in the oil with 1 tsp each of paprika and cumin, 6 minutes.', 'Add the {protein}: {protein.cook}.', 'Prepare the {veg}: {veg.cook}.', 'Warm the {carb} ({carb.cook}) and fill them.'],
    utensils: ['Frying pan'],
  },
  {
    id: 'chili', meal: 'main', name: '{protein} chili', subtitle: 'with {carb}', minutes: 30, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 170, options: ['beef', 'black_beans', 'lentils', 'chicken_thigh'] },
      { key: 'carb', role: 'c', grams: 80, options: ['rice', 'sweet'] },
    ],
    fixed: [{ ingredientId: 'tomato', grams: 200, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'pepper', grams: 100, role: 'v' }, { ingredientId: 'oil', grams: 6, role: 'v' }],
    steps: ['Soften the onion and pepper in the oil, 5 minutes.', 'Add the {protein}: {protein.cook}. Stir in 1 tsp each of chili, cumin and paprika.', 'Add the tomatoes; simmer 15 minutes.', 'Meanwhile, cook the {carb}: {carb.cook}. Serve the chili with the {carb}.'],
    utensils: ['Casserole', 'Saucepan'],
  },
  {
    id: 'shakshuka', meal: 'main', name: '{protein} shakshuka', subtitle: 'with {veg} and {carb}', minutes: 25, difficulty: 'Medium',
    slots: [
      { key: 'protein', role: 'p', grams: 180, options: ['eggs', 'tofu'] },
      { key: 'carb', role: 'c', grams: 90, options: ['bread', 'gf_bread', 'couscous'] },
      { key: 'veg', role: 'v', grams: 150, options: ['pepper', 'spinach', 'courgette'] },
    ],
    fixed: [{ ingredientId: 'tomato', grams: 200, role: 'v' }, { ingredientId: 'onion', grams: 50, role: 'v' }, { ingredientId: 'oil', grams: 6, role: 'v' }],
    steps: ['Cook the onion and the {veg} in the oil, 6 minutes.', 'Add the tomatoes, 1 tsp cumin and paprika; simmer 8 minutes.', 'Make wells and add the {protein}: {protein.cook}.', 'Serve with the {carb}: {carb.cook}.'],
    utensils: ['Deep frying pan with a lid'],
  },
  {
    id: 'salad', meal: 'main', name: 'Warm {protein} & {carb} salad', subtitle: 'with {veg} and spinach', minutes: 20, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['tuna', 'chicken', 'eggs', 'chickpeas', 'halloumi'] },
      { key: 'carb', role: 'c', grams: 70, options: ['quinoa', 'couscous', 'potatoes'] },
      { key: 'veg', role: 'v', grams: 150, options: ['cherry_tomatoes', 'cucumber', 'green_beans'] },
    ],
    fixed: [{ ingredientId: 'spinach', grams: 50, role: 'v' }, { ingredientId: 'oil', grams: 10, role: 'v' }],
    steps: ['Cook the {carb}: {carb.cook}.', 'Prepare the {protein}: {protein.cook}.', 'Prepare the {veg}: {veg.cook}.', 'Toss everything with the spinach, the oil, lemon, salt and pepper.'],
    utensils: ['Saucepan', 'Salad bowl'],
  },
  {
    id: 'pesto', meal: 'main', name: '{protein} pesto {carb}', subtitle: 'with {veg} and cherry tomatoes', minutes: 20, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['chicken', 'prawns', 'chickpeas', 'tuna'] },
      { key: 'carb', role: 'c', grams: 90, options: ['pasta', 'spaghetti'] },
      { key: 'veg', role: 'v', grams: 150, options: ['courgette', 'broccoli', 'peas', 'spinach'] },
    ],
    fixed: [{ ingredientId: 'pesto', grams: 25, role: 'v' }, { ingredientId: 'cherry_tomatoes', grams: 100, role: 'v' }],
    steps: ['Cook the {carb}: {carb.cook}; add the {veg} to the pot for the last 4 minutes.', 'Prepare the {protein}: {protein.cook}.', 'Drain, keeping a splash of the water. Toss with the pesto, the {protein} and the halved tomatoes.'],
    utensils: ['Large pot', 'Frying pan'],
  },
  {
    id: 'oats', meal: 'breakfast', name: 'Overnight oats with {fruit}', subtitle: 'and skyr', minutes: 5, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 150, options: ['skyr'] },
      { key: 'carb', role: 'c', grams: 50, options: ['oats', 'gf_oats'] },
      { key: 'fruit', role: 'v', grams: 100, options: ['banana', 'berries'] },
    ],
    fixed: [],
    steps: ['The night before, mix the oats, the skyr and 100 ml of water or milk in a jar.', 'In the morning, top with the {fruit}.'],
    utensils: ['Jar'],
  },
  {
    id: 'eggs_toast', meal: 'breakfast', name: 'Scrambled eggs on toast', subtitle: 'with {veg}', minutes: 10, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 120, options: ['eggs'] },
      { key: 'carb', role: 'c', grams: 60, options: ['bread', 'gf_bread'] },
      { key: 'veg', role: 'v', grams: 80, options: ['spinach', 'cherry_tomatoes', 'mushrooms'] },
    ],
    fixed: [{ ingredientId: 'oil', grams: 4, role: 'v' }],
    steps: ['Cook the {veg} in the oil: {veg.cook}.', 'Scramble the {protein} on low heat, stirring, 3 minutes.', 'Serve on the toasted {carb}.'],
    utensils: ['Frying pan'],
  },
  {
    id: 'tofu_toast', meal: 'breakfast', name: 'Tofu scramble on toast', subtitle: 'with {veg}', minutes: 10, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 120, options: ['tofu'] },
      { key: 'carb', role: 'c', grams: 60, options: ['bread', 'gf_bread'] },
      { key: 'veg', role: 'v', grams: 80, options: ['spinach', 'cherry_tomatoes', 'mushrooms'] },
    ],
    fixed: [{ ingredientId: 'oil', grams: 4, role: 'v' }],
    steps: ['Cook the {veg} in the oil: {veg.cook}.', 'Crumble the tofu into the pan with a pinch of turmeric, 4 minutes.', 'Serve on the toasted {carb}.'],
    utensils: ['Frying pan'],
  },
];
