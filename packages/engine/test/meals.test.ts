import { describe, expect, it } from 'vitest';
import { basket, mealTargets, portion, quickPlan } from '../src';
import { BOOK, RECIPES } from './fixtures';

const R = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
const day = { kcal: 2250, proteinG: 157 }; // the prototype's Alex
const [lunch, dinner] = mealTargets(day, 2);
const grams = (p: ReturnType<typeof portion>) => Object.fromEntries(p.items.map((i) => [i.ingredientId, i.grams]));

describe('portion', () => {
  it('splits kcal 45/55 and protein evenly for 2 meals', () => {
    expect(lunch).toEqual({ kcal: 1012.5, proteinG: 78.5 });
    expect(dinner!.kcal).toBeCloseTo(1237.5);
  });
  it('hits calories and protein when the recipe allows it (±15 kcal, ±2 g)', () => {
    for (const id of ['bowl', 'bolo', 'fajita', 'chili']) {
      const p = portion(R[id]!, BOOK, lunch!);
      expect(Math.abs(p.gap.kcal), id).toBeLessThanOrEqual(15);
      expect(Math.abs(p.gap.proteinG), id).toBeLessThanOrEqual(2);
    }
  });
  it('counts the protein in carb sources (the prototype landed 12 g over on the bolognese)', () => {
    expect(grams(portion(R.bolo!, BOOK, lunch!))).toEqual({ beef: 265, pasta: 155, tomato: 200, onion: 60, oil: 8 });
  });
  it('calories first: every recipe hits the meal kcal (±3 %) at every size, whatever the protein', () => {
    for (const d of [{ kcal: 1500, proteinG: 110 }, day, { kcal: 3200, proteinG: 170 }])
      for (const t of mealTargets(d, 2)) for (const r of RECIPES) {
        const p = portion(r, BOOK, t);
        expect(Math.abs(p.gap.kcal), `${r.id} ${Math.round(t.kcal)}`).toBeLessThanOrEqual(t.kcal * 0.03);
      }
  });
  it('protein is the optimisation: a low-protein recipe still hits kcal and reports its protein gap', () => {
    const p = portion(R.dal!, BOOK, lunch!);
    expect(Math.abs(p.gap.kcal)).toBeLessThanOrEqual(15);
    expect(p.gap.proteinG).toBeLessThan(-20);
  });
  it('rounds to 5 g, and to 1 g under 30 g', () => {
    for (const r of RECIPES) for (const i of portion(r, BOOK, dinner!).items) expect(i.grams < 30 || i.grams % 5 === 0, `${r.id} ${i.ingredientId}`).toBe(true);
  });
  it('keeps fixed items (vegetables, oil) as written', () => expect(grams(portion(R.dal!, BOOK, dinner!)).spinach).toBe(150));
});

describe('basket', () => {
  it('rounds up to whole packs, pantry items count once', () => {
    const one = portion(R.bolo!, BOOK, dinner!);
    const b = basket([one, one, one], BOOK);
    const g = 3 * one.items.find((i) => i.ingredientId === 'beef')!.grams; // 3 × 240 g = 720 g of beef, packs of 500 g
    expect(b.rows.find((r) => r.ingredientId === 'beef')).toMatchObject({ grams: g, packs: Math.ceil(g / 500), eur: Math.ceil(g / 500) * 6.8 });
    expect(b.rows.find((r) => r.ingredientId === 'oil')!.packs).toBe(1);
    expect(b.rows[0]!.eur).toBeGreaterThanOrEqual(b.rows[1]!.eur);
  });
});

describe('quick plan', () => {
  const dinners = RECIPES.filter((r) => r.id !== 'oats');
  const plan = quickPlan({ recipes: dinners, book: BOOK, day, mealsPerDay: 2, budgetEur: 100, previousDinner: 'bowl' });
  it('plans 7 dinners, never the same two days running, at most twice', () => {
    expect(plan.dinners).toHaveLength(7);
    plan.dinners.forEach((d, i) => i > 0 && expect(d).not.toBe(plan.dinners[i - 1]));
    expect(plan.dinners[0]).not.toBe('bowl');
    for (const id of new Set(plan.dinners)) expect(plan.dinners.filter((d) => d === id).length).toBeLessThanOrEqual(2);
  });
  it("lunch is yesterday's dinner", () => expect(plan.lunches).toEqual(['bowl', ...plan.dinners.slice(0, 6)]));
  it('reports the basket against the budget', () => {
    expect(plan.basketEur).toBeGreaterThan(0);
    expect(plan.reason).toContain('€');
    const tight = quickPlan({ recipes: dinners, book: BOOK, day, mealsPerDay: 2, budgetEur: 20, previousDinner: null });
    expect(tight.underBudget).toBe(false);
  });
  it('shares ingredients: fewer distinct ingredients than recipes would need', () => {
    const distinct = new Set(plan.dinners.flatMap((id) => R[id]!.items.map((i) => i.ingredientId)));
    expect(distinct.size).toBeLessThanOrEqual(14);
  });
});
