import { describe, expect, it } from 'vitest';
import { INGREDIENTS, fromOff, nutritionProblem, offDietConflict, parsePackG } from '../src';

describe('pack weight from the Carrefour packaging text', () => {
  it.each([
    ['la barquette de 720g', 720],
    ['le paquet 500g', 500],
    ['les 2 sachets de 125 g', 250],
    ['les 4 pots de 100g', 400],
    ['4 x 120 g', 480],
    ['les 3 boites de 400 g', 1200],
    ['la boite de 420g net égoutté', 420],
    ['la boîte de 200 g net égoutté 130 g', 130],
    ['les 2 boîtes de 140 g net égoutté - 280 g', 280],
    ['la barquette de 4 - 400g', 400],
    ['le sachet de 20 tranches - 500g', 500],
    ["le paquet d'1Kg", 1000],
    ['Le sachet de 1,5Kg', 1500],
    ['le kilo', 1000],
    ['1 kg e', 1000],
    ['les 500g - 2 pièces environ', 500],
    ["la bouteille d'1L", 1000],
    ['la bouteille de 125 mL', 125],
    ['12,5cL', 125],
    ['le lot de 20 œufs', 1200],
  ])('%s → %i g', (text, g) => expect(parsePackG(text)).toBe(g));
  it('no weight in the text → null (the caller needs packG)', () => {
    expect(parsePackG('la pièce')).toBeNull();
    expect(parsePackG('le sachet de 5 fruits')).toBeNull();
  });
});

describe('nutrition plausibility', () => {
  it('accepts real labels, fibre included', () => {
    expect(nutritionProblem({ kcal: 320, proteinG: 25, fatG: 1.1, carbsG: 43, fibreG: 18 })).toBeNull(); // red lentils
    expect(nutritionProblem({ kcal: 822, proteinG: 0, fatG: 91, carbsG: 0 })).toBeNull(); // olive oil
  });
  it('refuses the Open Food Facts errors we met on Carrefour products', () => {
    expect(nutritionProblem({ kcal: 0, proteinG: 19, fatG: 20, carbsG: 0 })).toContain("doesn't match"); // minced beef with 0 kcal
    expect(nutritionProblem({ kcal: 168, proteinG: 16, fatG: 23, carbsG: 0 })).toContain("doesn't match"); // feta: kcal from another row
    expect(nutritionProblem({ kcal: 400, proteinG: 60, fatG: 30, carbsG: 30 })).toContain('more than 100 g');
  });
  it('every product of the fallback catalog passes, and its pack weight matches its packaging', () => {
    for (const i of INGREDIENTS) {
      expect(nutritionProblem(i), i.id).toBeNull();
      expect(i.ean, i.id).toMatch(/^\d{8,14}$/);
      const parsed = parsePackG(i.packaging!);
      if (parsed !== null && i.id !== 'oil') expect(i.packG, i.id).toBe(parsed);
    }
  });
});

describe('Open Food Facts', () => {
  const chicken = { product_name: 'Escalopes de poulet', nutriments: { 'energy-kcal_100g': 106, proteins_100g: 23, fat_100g: 1.5, carbohydrates_100g: 0.1, fiber_100g: 0 }, allergens_tags: [] };
  it('maps per-100 g values, allergens and diet tags', () => {
    expect(fromOff(chicken).nutrition).toEqual({ kcal: 106, proteinG: 23, fatG: 1.5, carbsG: 0.1, fibreG: 0 });
    const pesto = fromOff({ nutriments: { 'energy-kcal_100g': 447, proteins_100g: 2.6, fat_100g: 46, carbohydrates_100g: 3.2 }, allergens_tags: ['en:eggs', 'en:milk', 'en:nuts', 'en:unknown'], ingredients_analysis_tags: ['en:non-vegan', 'en:vegetarian'] });
    expect(pesto.allergens).toEqual(['Eggs', 'Milk', 'Nuts']);
    expect(pesto).toMatchObject({ nonVegan: true, nonVegetarian: false });
  });
  it('no values, or values that fail the check → no nutrition, with the reason', () => {
    expect(fromOff({ product_name: 'Filet de poulet' })).toMatchObject({ nutrition: null, problem: 'no nutrition values on Open Food Facts' });
    expect(fromOff({ nutriments: { 'energy-kcal_100g': 0, proteins_100g: 19, fat_100g: 20, carbohydrates_100g: 0 } }).problem).toContain('look wrong');
  });
  it('flags a product Claude called plant-based that Open Food Facts says is not', () => {
    expect(offDietConflict(undefined, { nonVegan: true, nonVegetarian: false }, 'vegan')).toContain('not vegan');
    expect(offDietConflict('dairy', { nonVegan: true, nonVegetarian: true }, 'vegetarian')).toContain('not vegetarian');
    expect(offDietConflict(undefined, { nonVegan: true, nonVegetarian: false }, 'omnivore')).toBeNull();
  });
});
