// Owned by plan. The fallback food catalog: real Carrefour products and the recipe templates the generator fills.
// It serves users who plan without Claude (and the evaluators). With Claude, the user's Claude writes the recipes and
// picks the products itself in the Carrefour MCP (see docs/engine-defaults.md, "Meals with Claude").
// The API seeds the database from this file; after that, the database is the source (the team adds templates there).
//
// Products: Carrefour Market Paris Saint-Marcel (drive), searched with the Carrefour MCP on 2026-12-08: EAN, packaging
// text and price as the shop shows them. Nutrition per 100 g as sold: from Open Food Facts by EAN (`off`), or from a
// generic table (`ref`, CIQUAL / USDA) for fresh produce sold loose, products Open Food Facts doesn't have, and the two
// whose Open Food Facts values fail the plausibility check (minced beef: 0 kcal; honey: 0 kcal).
// Pack grams come from the packaging text (parsePackG), except where it has no weight.
// The prototype's 8 recipes are combinations of these templates (bolognese = pasta + beef + penne, dal = curry + lentils + rice…).
import { parsePackG } from './products';
import type { Ingredient, IngredientBook, RecipeTemplate } from './types';

interface Sold { ean: string; brand?: string; packaging: string; eur: number; packG?: number }
/** id, name, label, kind, [kcal, protein, fat, carbs, fibre?] per 100 g, nutrition source, how Carrefour sells it, extra tags. */
const I = (id: string, name: string, label: string, kind: Ingredient['kind'], m: [number, number, number, number, number?], src: 'off' | 'ref', sold: Sold, extra: Partial<Ingredient> = {}): Ingredient => {
  const packG = sold.packG ?? parsePackG(sold.packaging);
  if (!packG) throw new Error(`${id}: no pack weight in "${sold.packaging}"`);
  return {
    id, name, label, kind, kcal: m[0], proteinG: m[1], fatG: m[2], carbsG: m[3], ...(m[4] !== undefined ? { fibreG: m[4] } : {}),
    packG, packEur: sold.eur, ean: sold.ean, ...(sold.brand ? { brand: sold.brand } : {}), packaging: sold.packaging,
    nutritionSource: src === 'off' ? 'openfoodfacts' : 'reference', ...extra,
  };
};

export const INGREDIENTS: Ingredient[] = [
  // Protein sources
  I('chicken', 'Chicken breast fillets', 'chicken', 'protein', [106, 23, 1.5, 0.1, 0], 'off', { ean: '3266980123987', brand: 'Le Gaulois', packaging: 'la barquette de 720g', eur: 11.09 }, { animal: 'poultry', cook: 'sear in a hot pan, 6–7 minutes, until cooked through' }),
  I('beef', 'Lean minced beef 5%', 'beef', 'protein', [124, 21, 4.5, 0], 'ref', { ean: '3245415074230', brand: 'Carrefour Le Marché', packaging: 'la barquette de 500g', eur: 8.99 }, { animal: 'meat', cook: 'brown and break up in a hot pan, 5 minutes' }),
  I('steak', 'Beef steak', 'beef', 'protein', [124, 22, 4, 0], 'ref', { ean: '2006000200332', packaging: 'la barquette de 150g', eur: 3.17 }, { animal: 'meat', noun: 'beef', cook: 'slice in thin strips and sear on very high heat, 2–3 minutes' }),
  I('salmon', 'Salmon fillets', 'salmon', 'protein', [221, 20, 15.5, 0.6], 'off', { ean: '3523680491946', packaging: '4 x 120 g', eur: 12.99 }, { animal: 'fish', allergens: ['Fish'], cook: 'roast skin down at 200 °C, 12 minutes' }),
  I('cod', 'Cod loin', 'cod', 'protein', [82, 18, 0.7, 0], 'ref', { ean: '3523680364196', packaging: 'la barquette de 300g', eur: 11.99 }, { animal: 'fish', allergens: ['Fish'], cook: 'roast at 200 °C, 10–12 minutes' }),
  I('tuna', 'Tuna in water', 'tuna', 'protein', [102, 24, 0.7, 0, 0], 'off', { ean: '3560071095826', brand: 'Carrefour', packaging: 'les 2 boîtes de 140 g net égoutté - 280 g', eur: 4.29 }, { animal: 'fish', allergens: ['Fish'], cook: 'drain and flake' }),
  I('prawns', 'Cooked peeled prawns', 'prawn', 'protein', [65, 13, 0.7, 0, 0], 'off', { ean: '3560070393763', brand: 'Carrefour', packaging: 'la barquette de 125g', eur: 2.49 }, { noun: 'prawns', animal: 'shellfish', allergens: ['Crustaceans', 'Sulphites'], cook: 'warm through in a hot pan, 2 minutes' }),
  I('eggs', 'Eggs', 'egg', 'protein', [140, 13, 9.8, 0.5, 0], 'off', { ean: '3560071098292', brand: 'Carrefour', packaging: 'le lot de 20 œufs', eur: 4.95 }, { noun: 'eggs', animal: 'egg', allergens: ['Eggs'], cook: 'crack in and cook until the whites set, 6–8 minutes' }),
  I('tofu', 'Firm tofu', 'tofu', 'protein', [129, 14, 7.1, 0, 5.2], 'off', { ean: '3770003961000', brand: 'Locadelice', packaging: 'le paquet de 250g', eur: 3.59 }, { allergens: ['Soya'], cook: 'press dry, cube and crisp in a hot pan, 8 minutes' }),
  I('lentils', 'Red lentils', 'lentil', 'protein', [320, 25, 1.1, 43, 18], 'off', { ean: '3560070829651', brand: "Carrefour Classic'", packaging: 'le paquet 500g', eur: 1.75 }, { noun: 'lentils', cook: 'rinse, then simmer in 3 times their volume of water, 15 minutes' }),
  I('chickpeas', 'Chickpeas', 'chickpea', 'protein', [119, 6.1, 2.8, 15, 5.2], 'off', { ean: '3560071527440', brand: "Carrefour Classic'", packaging: 'la boite de 420g net égoutté', eur: 1.39 }, { noun: 'chickpeas', cook: 'drain and rinse' }),
  I('kidney_beans', 'Red kidney beans', 'kidney bean', 'protein', [104, 7.2, 0.8, 14, 6.4], 'off', { ean: '3560070439140', brand: "Carrefour Classic'", packaging: 'la boite de 500g net égoutté', eur: 1.69 }, { noun: 'kidney beans', cook: 'drain and rinse' }),
  I('halloumi', 'Halloumi', 'halloumi', 'protein', [313, 20, 25, 2.1], 'off', { ean: '5202877000786', brand: 'Simos', packaging: 'la barquette de 250g', eur: 4.75 }, { animal: 'dairy', allergens: ['Milk'], cook: 'slice and grill in a dry pan, 2 minutes a side' }),
  I('skyr', 'Plain skyr', 'skyr', 'protein', [57.5, 10, 0.2, 3.9, 0], 'off', { ean: '3033492056603', brand: 'Danone', packaging: 'le pot de 825g', eur: 5.39 }, { animal: 'dairy', allergens: ['Milk'] }),
  // Carb sources
  I('rice', 'Basmati rice', 'rice', 'carb', [349, 8.6, 0.9, 77, 0], 'off', { ean: '3560070837984', brand: 'Carrefour Extra', packaging: '1 kg', eur: 2.75 }, { cook: 'simmer in salted water for 12 minutes' }),
  I('quinoa', 'Quinoa', 'quinoa', 'carb', [365, 15, 6.8, 58, 7.6], 'off', { ean: '3560070826391', brand: 'Carrefour Bio', packaging: 'le sachet de 400g', eur: 3.29 }, { cook: 'rinse, then simmer for 15 minutes' }),
  I('couscous', 'Couscous', 'couscous', 'carb', [353, 13, 1.8, 69, 4.1], 'off', { ean: '3270190008606', brand: 'Carrefour Classic', packaging: "le paquet d'1Kg", eur: 1.69 }, { allergens: ['Gluten'], cook: 'cover with the same volume of boiling water, 5 minutes, then fluff' }),
  I('pasta', 'Wholewheat penne', 'penne', 'carb', [347, 13, 2.5, 64, 8], 'off', { ean: '8076809529433', brand: 'Barilla', packaging: 'la boîte de 500g', eur: 1.29 }, { allergens: ['Gluten'], cook: 'boil in salted water for 10 minutes' }),
  I('spaghetti', 'Spaghetti', 'spaghetti', 'carb', [355, 13, 1.9, 70, 3], 'off', { ean: '3560070328970', brand: "Carrefour Classic'", packaging: 'le paquet de 500 g', eur: 0.75 }, { allergens: ['Gluten'], cook: 'boil in salted water for 9 minutes' }),
  I('rice_noodles', 'Rice noodles', 'noodles', 'carb', [351, 7, 0.5, 79, 1], 'off', { ean: '3229820803395', brand: 'Tanoshi', packaging: 'Le paquet de 400g', eur: 2.79 }, { cook: 'soak in boiling water for 5 minutes, then drain' }),
  I('potatoes', 'Potatoes', 'potato', 'carb', [80.5, 1.8, 0.3, 16.7, 1.8], 'off', { ean: '3523680497290', brand: 'Simpl', packaging: "le filet d'1Kg", eur: 0.99 }, { noun: 'potatoes', cook: 'cut in wedges and roast at 200 °C for 30 minutes' }),
  I('sweet', 'Sweet potatoes', 'sweet potato', 'carb', [86, 1.6, 0.1, 20, 3], 'ref', { ean: '3000000041376', packaging: 'le kilo', eur: 2.19 }, { cook: 'cube and roast at 200 °C for 25 minutes' }),
  I('bread', 'Wholemeal sandwich bread', 'bread', 'carb', [220, 8.4, 3.1, 36, 7.1], 'off', { ean: '3560070449675', brand: "Carrefour Classic'", packaging: 'le paquet de 500g', eur: 1.49 }, { allergens: ['Gluten'], cook: 'toast' }),
  I('tortillas', 'Wheat tortillas', 'tortilla', 'carb', [326, 9.4, 7.3, 55, 1.8], 'off', { ean: '3245412563256', brand: 'Carrefour Sensation', packaging: 'le sachet de 320g', eur: 1.89 }, { noun: 'tortillas', allergens: ['Gluten'], cook: 'warm in a dry pan, 20 seconds a side' }),
  I('oats', 'Rolled oats', 'oats', 'carb', [372, 14, 7, 59, 10], 'off', { ean: '3560070614202', brand: 'Carrefour Original', packaging: 'le sachet de 500 g', eur: 0.85 }, { allergens: ['Gluten'] }),
  I('gf_bread', 'Gluten-free seeded bread', 'bread', 'carb', [257, 4.6, 7.7, 37, 9.5], 'off', { ean: '8008698011065', brand: 'Schär', packaging: 'le pain de 11 tranches - 350 g', eur: 3.18 }, { cook: 'toast' }),
  // Vegetables and fruit
  I('broccoli', 'Broccoli florets, frozen', 'broccoli', 'veg', [34, 2.4, 0, 3.5, 3], 'off', { ean: '3560071471484', brand: 'Simpl', packaging: 'le sachet de 900g', eur: 1.85 }, { cook: 'roast at 200 °C, 15 minutes' }),
  I('green_beans', 'Green beans, frozen', 'green beans', 'veg', [32, 1.9, 0.5, 3.8, 3.9], 'off', { ean: '3560070444373', brand: 'Simpl', packaging: "le sachet d'1Kg", eur: 1.49 }, { cook: 'steam or boil, 6 minutes' }),
  I('courgette', 'Courgettes', 'courgette', 'veg', [17, 1.2, 0.3, 3, 1.1], 'ref', { ean: '3523680490581', brand: 'Simpl', packaging: "le filet d'1Kg", eur: 2.59 }, { cook: 'slice and sauté, 5 minutes' }),
  I('pepper', 'Red peppers', 'pepper', 'veg', [31, 1, 0.3, 6, 2.1], 'ref', { ean: '3000000039281', packaging: 'les 500g - 2 pièces environ', eur: 2.99 }, { noun: 'peppers', cook: 'slice and sauté, 5 minutes' }),
  I('spinach', 'Chopped spinach, frozen', 'spinach', 'veg', [23, 2.8, 0.9, 0.6, 2.2], 'off', { ean: '3560070122257', brand: "Carrefour Classic'", packaging: "le sachet d'1Kg", eur: 1.39 }, { cook: 'stir in until hot, 3 minutes' }),
  I('mushrooms', 'White mushrooms', 'mushroom', 'veg', [22, 3.1, 0.3, 3.3, 1], 'ref', { ean: '3523680457805', packaging: 'la barquette de 200g', eur: 0.99 }, { noun: 'mushrooms', cook: 'slice and sauté until golden, 6 minutes' }),
  I('carrots', 'Carrots', 'carrot', 'veg', [41, 0.9, 0.2, 10, 2.8], 'ref', { ean: '3276558384832', packaging: 'le kilo', eur: 2.29 }, { noun: 'carrots', cook: 'cut in thin sticks and stir-fry, 4 minutes' }),
  I('peas', 'Garden peas, frozen', 'pea', 'veg', [56, 5, 0.6, 5.5, 4.3], 'off', { ean: '3270190020363', brand: "Carrefour Classic'", packaging: "le sachet d'1Kg", eur: 1.95 }, { noun: 'peas', cook: 'add for the last 3 minutes' }),
  I('cherry_tomatoes', 'Cherry tomatoes', 'cherry tomato', 'veg', [18, 0.9, 0.2, 3.9, 1.2], 'ref', { ean: '3276558775128', brand: 'Simpl', packaging: 'la barquette de 250g', eur: 0.99 }, { noun: 'cherry tomatoes', cook: 'halve' }),
  I('cucumber', 'Cucumber', 'cucumber', 'veg', [15, 0.7, 0.1, 3.6, 0.5], 'ref', { ean: '3000001038733', packaging: 'la pièce', eur: 1.59, packG: 300 }, { cook: 'dice' }),
  I('tomato', 'Crushed tomatoes', 'tomato', 'veg', [26, 1.2, 0.2, 3.9, 1.9], 'off', { ean: '0000080042556', brand: 'Mutti', packaging: 'la boite de 400 g', eur: 1.19 }, { noun: 'tomatoes' }),
  I('onion', 'Red onions', 'onion', 'veg', [40, 1.1, 0.1, 9, 1.7], 'ref', { ean: '3276558943169', brand: 'Simpl', packaging: 'le filet de 500g', eur: 0.99 }),
  I('banana', 'Bananas', 'banana', 'fruit', [89, 1.1, 0.3, 23, 2.6], 'ref', { ean: '3276558440996', brand: 'Simpl', packaging: 'le sachet de 5 fruits', eur: 0.99, packG: 600 }),
  I('berries', 'Mixed red berries, frozen', 'berries', 'fruit', [51, 1.1, 0, 7.9, 4.6], 'off', { ean: '3560071449018', brand: "Carrefour Classic'", packaging: 'le sachet de 500g', eur: 3.89 }),
  // Fats and sauces (fixed items, not scaled)
  I('oil', 'Extra virgin olive oil', 'olive oil', 'fat', [822, 0, 91, 0, 0], 'off', { ean: '3560070854998', brand: 'Carrefour Extra', packaging: "la bouteille d'1L", eur: 8.69, packG: 915 }, { pantry: true }),
  I('coconut', 'Coconut milk', 'coconut milk', 'sauce', [166, 1.6, 17, 1, 1.2], 'off', { ean: '3560071574963', brand: 'Carrefour', packaging: 'la brique de 200 ml', eur: 0.89 }),
  I('soy', 'Soy sauce', 'soy sauce', 'sauce', [32, 4, 0.5, 2.5, 0.7], 'off', { ean: '3245412654176', brand: 'Carrefour Sensation', packaging: 'la bouteille de 125mL', eur: 1.55 }, { pantry: true, allergens: ['Soya', 'Gluten'] }),
  I('honey', 'Flower honey', 'honey', 'sauce', [304, 0.3, 0, 82], 'ref', { ean: '3270190138778', brand: "Carrefour Classic'", packaging: 'le flacon de 250g', eur: 2.29 }, { pantry: true }),
  I('peanut_butter', 'Peanut butter', 'peanut butter', 'fat', [628, 27, 51, 12, 6.5], 'off', { ean: '3760020507350', brand: 'Jardin Bio étic', packaging: 'le pot de 350g', eur: 4.19 }, { pantry: true, allergens: ['Peanuts'] }),
  I('pesto', 'Basil pesto', 'pesto', 'sauce', [447, 2.6, 46, 3.2, 4.2], 'off', { ean: '3245413808196', brand: "Carrefour Classic'", packaging: 'le pot de 190g', eur: 1.65 }, { animal: 'dairy', allergens: ['Milk', 'Nuts', 'Eggs'] }),
  I('feta', 'Feta', 'feta', 'fat', [287, 18, 24, 0.7], 'off', { ean: '3560070149278', brand: 'Carrefour Extra', packaging: 'la barquette de 200g', eur: 2.59 }, { animal: 'dairy', allergens: ['Milk'] }),
];
export const CATALOG_BOOK: IngredientBook = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

export const TEMPLATES: RecipeTemplate[] = [
  {
    id: 'bowl', meal: 'main', name: '{protein} & {carb} bowl', subtitle: 'with roasted {veg}', minutes: 30, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 180, options: ['chicken', 'steak', 'salmon', 'tofu', 'prawns', 'halloumi'] },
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
      { key: 'protein', role: 'p', grams: 160, options: ['chicken', 'chickpeas', 'lentils', 'prawns', 'tofu'] },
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
      { key: 'protein', role: 'p', grams: 170, options: ['chicken', 'steak', 'prawns', 'tofu'] },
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
      { key: 'protein', role: 'p', grams: 170, options: ['salmon', 'cod', 'chicken', 'halloumi', 'chickpeas'] },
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
      { key: 'protein', role: 'p', grams: 170, options: ['chicken', 'steak', 'kidney_beans', 'prawns', 'halloumi'] },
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
      { key: 'protein', role: 'p', grams: 170, options: ['beef', 'kidney_beans', 'lentils', 'chicken'] },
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
      { key: 'carb', role: 'c', grams: 50, options: ['oats'] },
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
  {
    id: 'wraps', meal: 'main', name: '{protein} wraps', subtitle: 'with {veg} and skyr sauce', minutes: 15, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['chicken', 'steak', 'tuna', 'chickpeas', 'tofu'] },
      { key: 'carb', role: 'c', grams: 90, options: ['tortillas'] },
      { key: 'veg', role: 'v', grams: 150, options: ['cucumber', 'cherry_tomatoes', 'pepper'] },
    ],
    fixed: [{ ingredientId: 'skyr', grams: 60, role: 'p' }, { ingredientId: 'spinach', grams: 40, role: 'v' }],
    steps: ['Prepare the {protein}: {protein.cook}.', 'Slice the {veg}. Mix the skyr with salt, pepper and a squeeze of lemon.', 'Warm the {carb} in a dry pan, 20 seconds a side.', 'Spread the sauce, then fill with the spinach, the {veg} and the {protein}. Roll tight.'],
    utensils: ['Frying pan'],
  },
  {
    id: 'fried_rice', meal: 'main', name: '{protein} fried rice', subtitle: 'with {veg}', minutes: 20, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['chicken', 'prawns', 'tofu', 'steak'] },
      { key: 'carb', role: 'c', grams: 85, options: ['rice'] },
      { key: 'veg', role: 'v', grams: 160, options: ['peas', 'carrots', 'broccoli', 'pepper'] },
    ],
    fixed: [{ ingredientId: 'soy', grams: 20, role: 'v' }, { ingredientId: 'onion', grams: 50, role: 'v' }, { ingredientId: 'oil', grams: 10, role: 'v' }],
    steps: ['Cook the {carb}: {carb.cook}. Spread it on a plate to dry out for 10 minutes.', 'Heat the oil in a wok. Add the {protein}: {protein.cook}. Set aside.', 'Stir-fry the onion and the {veg}, 4 minutes.', 'Add the {carb} and the soy sauce, press it against the pan to crisp for 3 minutes, then fold the {protein} back in.'],
    utensils: ['Wok', 'Saucepan'],
  },
  {
    id: 'soup', meal: 'main', name: 'Hearty {protein} soup', subtitle: 'with {veg} and {carb}', minutes: 35, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 150, options: ['lentils', 'chickpeas', 'kidney_beans', 'chicken'] },
      { key: 'carb', role: 'c', grams: 130, options: ['bread', 'gf_bread', 'potatoes'] },
      { key: 'veg', role: 'v', grams: 200, options: ['carrots', 'courgette', 'spinach', 'pepper'] },
    ],
    fixed: [{ ingredientId: 'tomato', grams: 200, role: 'v' }, { ingredientId: 'onion', grams: 60, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }],
    steps: ['Soften the chopped onion in the oil, 4 minutes. Add the {veg}: {veg.cook}.', 'Add the {protein} and the tomatoes with 400 ml of water, salt, pepper and 1 tsp cumin.', 'Simmer 20 minutes, until everything is soft.', 'Serve with the {carb}.'],
    utensils: ['Large pot'],
  },
  {
    id: 'frittata', meal: 'main', name: 'Feta {protein} frittata', subtitle: 'with {veg} and {carb}', minutes: 25, difficulty: 'Medium',
    slots: [
      { key: 'protein', role: 'p', grams: 200, options: ['eggs'] },
      { key: 'carb', role: 'c', grams: 250, options: ['potatoes', 'sweet'] },
      { key: 'veg', role: 'v', grams: 150, options: ['spinach', 'mushrooms', 'pepper', 'courgette'] },
    ],
    fixed: [{ ingredientId: 'feta', grams: 40, role: 'p' }, { ingredientId: 'oil', grams: 10, role: 'v' }],
    steps: ['Cut the {carb} in small cubes and cook in half the oil, covered, 10 minutes.', 'Add the {veg}: {veg.cook}.', 'Pour in the beaten {protein}, crumble the feta on top and cook on low heat, 6 minutes.', 'Finish under the grill for 3 minutes, until golden.'],
    utensils: ['Ovenproof frying pan'],
  },
  {
    id: 'tacos', meal: 'main', name: '{protein} tacos', subtitle: 'with {veg} and skyr', minutes: 20, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 170, options: ['beef', 'chicken', 'kidney_beans', 'tofu'] },
      { key: 'carb', role: 'c', grams: 90, options: ['tortillas'] },
      { key: 'veg', role: 'v', grams: 150, options: ['cucumber', 'cherry_tomatoes', 'pepper'] },
    ],
    fixed: [{ ingredientId: 'skyr', grams: 60, role: 'p' }, { ingredientId: 'onion', grams: 40, role: 'v' }],
    steps: ['Prepare the {protein}: {protein.cook}. Season with 1 tsp paprika and 1 tsp cumin.', 'Chop the {veg} and the onion. Season with salt and lemon.', 'Warm the {carb} in a dry pan.', 'Fill with the {protein}, the {veg} and a spoon of skyr.'],
    utensils: ['Frying pan'],
  },
  {
    id: 'stuffed_peppers', meal: 'main', name: '{protein} stuffed peppers', subtitle: 'with {carb}', minutes: 40, difficulty: 'Medium',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['beef', 'lentils', 'chickpeas', 'tuna'] },
      { key: 'carb', role: 'c', grams: 70, options: ['rice', 'quinoa', 'couscous'] },
    ],
    fixed: [{ ingredientId: 'pepper', grams: 250, role: 'v' }, { ingredientId: 'tomato', grams: 150, role: 'v' }, { ingredientId: 'onion', grams: 50, role: 'v' }, { ingredientId: 'oil', grams: 8, role: 'v' }],
    steps: ['Heat the oven to 190 °C. Halve the peppers and remove the seeds.', 'Cook the {carb}: {carb.cook}.', 'Soften the onion in the oil, add the {protein}: {protein.cook}. Mix with the {carb} and half the tomatoes.', 'Fill the peppers, pour the rest of the tomatoes around, and bake 25 minutes.'],
    utensils: ['Baking dish', 'Saucepan', 'Frying pan'],
  },
  {
    id: 'noodle_soup', meal: 'main', name: '{protein} noodle soup', subtitle: 'with {veg}', minutes: 20, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['chicken', 'prawns', 'tofu', 'steak'] },
      { key: 'carb', role: 'c', grams: 80, options: ['rice_noodles'] },
      { key: 'veg', role: 'v', grams: 150, options: ['mushrooms', 'carrots', 'spinach', 'broccoli'] },
    ],
    fixed: [{ ingredientId: 'soy', grams: 20, role: 'v' }, { ingredientId: 'onion', grams: 40, role: 'v' }, { ingredientId: 'oil', grams: 6, role: 'v' }],
    steps: ['Soften the sliced onion in the oil, 3 minutes. Add 600 ml of water, the soy sauce and a grated garlic clove; bring to a simmer.', 'Add the {protein}: {protein.cook}.', 'Add the {veg} for the last 4 minutes.', 'Cook the {carb}: {carb.cook}. Put it in bowls and ladle the broth over.'],
    utensils: ['Large pot', 'Saucepan'],
  },
  {
    id: 'buddha', meal: 'main', name: '{protein} Buddha bowl', subtitle: 'with {carb} and {veg}', minutes: 30, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 160, options: ['tofu', 'chickpeas', 'salmon', 'halloumi', 'eggs'] },
      { key: 'carb', role: 'c', grams: 100, options: ['quinoa', 'sweet', 'rice'] },
      { key: 'veg', role: 'v', grams: 200, options: ['carrots', 'cucumber', 'broccoli', 'cherry_tomatoes'] },
    ],
    fixed: [{ ingredientId: 'spinach', grams: 50, role: 'v' }, { ingredientId: 'honey', grams: 8, role: 'v' }, { ingredientId: 'oil', grams: 10, role: 'v' }],
    steps: ['Cook the {carb}: {carb.cook}.', 'Prepare the {protein}: {protein.cook}.', 'Prepare the {veg}: {veg.cook}. Whisk the oil, honey, lemon, salt and pepper for the dressing.', 'Build the bowl with the spinach, the {carb}, the {veg} and the {protein}. Pour over the dressing.'],
    utensils: ['Saucepan', 'Frying pan', 'Bowl'],
  },
  {
    id: 'skyr_bowl', meal: 'breakfast', name: 'Skyr bowl with {fruit}', subtitle: 'oats and peanut butter', minutes: 5, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 200, options: ['skyr'] },
      { key: 'carb', role: 'c', grams: 40, options: ['oats'] },
      { key: 'fruit', role: 'v', grams: 100, options: ['banana', 'berries'] },
    ],
    fixed: [{ ingredientId: 'peanut_butter', grams: 15, role: 'v' }],
    steps: ['Put the skyr in a bowl.', 'Top with the {carb}, the sliced {fruit} and the peanut butter.'],
    utensils: ['Bowl'],
  },
  {
    id: 'pb_toast', meal: 'breakfast', name: 'Peanut butter {fruit} toast', subtitle: 'with skyr', minutes: 5, difficulty: 'Easy',
    slots: [
      { key: 'protein', role: 'p', grams: 150, options: ['skyr'] },
      { key: 'carb', role: 'c', grams: 70, options: ['bread', 'gf_bread'] },
      { key: 'fruit', role: 'v', grams: 100, options: ['banana', 'berries'] },
    ],
    fixed: [{ ingredientId: 'peanut_butter', grams: 20, role: 'v' }],
    steps: ['Toast the {carb}.', 'Spread the peanut butter and top with the sliced {fruit}.', 'Serve with the skyr on the side.'],
    utensils: ['Toaster'],
  },
  {
    id: 'omelette', meal: 'breakfast', name: 'Fluffy {protein} omelette', subtitle: 'with {veg}', minutes: 10, difficulty: 'Medium',
    slots: [
      { key: 'protein', role: 'p', grams: 150, options: ['eggs'] },
      { key: 'carb', role: 'c', grams: 60, options: ['bread', 'gf_bread'] },
      { key: 'veg', role: 'v', grams: 100, options: ['mushrooms', 'spinach', 'pepper', 'cherry_tomatoes'] },
    ],
    fixed: [{ ingredientId: 'oil', grams: 5, role: 'v' }],
    steps: ['Cook the {veg} in half the oil: {veg.cook}. Set aside.', 'Beat the {protein} with salt and pepper and pour into the hot pan with the rest of the oil.', 'When almost set, add the {veg}, fold in half and slide onto a plate.', 'Serve with the toasted {carb}.'],
    utensils: ['Non-stick frying pan'],
  },
];
