import { describe, expect, it } from 'vitest';
import { basketLine, mealImage, qty, stepParts } from './format';

describe('My meals helpers', () => {
  it('the photo of a dish is picked by its template and protein', () => {
    expect(mealImage('bowl:chicken+rice+broccoli')).toBe('/img/meals/bowl-chicken.jpg');
    expect(mealImage('noodle_soup:tofu+rice_noodles+spinach')).toBe('/img/meals/noodle_soup-tofu.jpg');
    expect(mealImage('claude:something')).toBeNull();
  });
  it('quantities', () => {
    expect(qty(400)).toBe('400 g');
    expect(qty(1250)).toBe('1.3 kg');
    expect(qty(30, true)).toBe('30 ml');
  });
  it('the basket line says who it feeds and how it is cooked', () => {
    expect(basketLine({ meals: 14, recipes: 8, ingredients: 20, people: 1 }, true)).toBe('14 meals from 8 recipes and 20 ingredients, cooked in batches so nothing is wasted.');
    expect(basketLine({ meals: 14, recipes: 14, ingredients: 30, people: 3.2 }, false)).toBe('14 meals from 14 recipes and 30 ingredients, for 3.2 portions of each.');
  });
  it('bolds times and temperatures in steps', () => {
    expect(stepParts('Bake 20 minutes at 200°C.')).toEqual([{ text: 'Bake ', bold: false }, { text: '20 minutes', bold: true }, { text: ' at ', bold: false }, { text: '200°C', bold: true }, { text: '.', bold: false }]);
  });
});
