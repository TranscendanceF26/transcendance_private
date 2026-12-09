import { describe, expect, it } from 'vitest';
import { CATALOG_BOOK as BOOK, TEMPLATES, allowed, basket, householdPortions, fromId, generateRecipes, mealTargets, planWeek, portion, swap, weekMenu, type FoodPrefs, type MenuInput } from '../src';

const omni: FoodPrefs = { diet: 'omnivore', allergens: [], dislikes: [], maxMinutes: 60 };
const base: MenuInput = { templates: TEMPLATES, book: BOOK, prefs: omni, goal: 'lose', day: { kcal: 2250, proteinG: 157 }, mealsPerDay: 2, budgetEur: 100, weekStart: '2027-01-04' };
const animals = (id: string) => fromId(id, TEMPLATES, BOOK)!.items.map((i) => BOOK[i.ingredientId]!.animal);

describe('catalog', () => {
  it('every template option and fixed item exists in the ingredient catalog', () => {
    for (const t of TEMPLATES) for (const id of [...t.slots.flatMap((s) => s.options), ...t.fixed.map((f) => f.ingredientId)]) expect(BOOK[id], `${t.id} ${id}`).toBeDefined();
  });
  it('the prototype dishes are combinations of templates', () => {
    expect(fromId('pasta:beef+pasta+courgette', TEMPLATES, BOOK)!.name).toBe('Beef penne in tomato sauce');
    expect(fromId('curry:lentils+rice+spinach', TEMPLATES, BOOK)!.name).toBe('Lentil curry');
  });
});

describe('generating dishes', () => {
  const all = generateRecipes(TEMPLATES, BOOK, omni);
  it('makes hundreds of dishes from 24 templates', () => expect(all.length).toBeGreaterThan(500));
  it('fills names, subtitles and steps with the chosen ingredients', () => {
    const r = fromId('bowl:salmon+quinoa+broccoli', TEMPLATES, BOOK)!;
    expect(r.name).toBe('Salmon & quinoa bowl');
    expect(r.subtitle).toBe('with roasted broccoli');
    expect(fromId('curry:chickpeas+rice+spinach', TEMPLATES, BOOK)!.steps[1]).toBe('Add the chickpeas: drain and rinse.');
    expect(r.steps.join(' ')).toContain('Cook the quinoa: rinse, then simmer for 15 minutes');
    expect(r.steps.join(' ')).not.toMatch(/[{}]/);
    for (const d of all) expect(d.steps.join(' ') + d.name, d.id).not.toMatch(/[{}]/);
  });
  it('labels dishes like a meal kit menu', () => {
    expect(fromId('stirfry:tofu+rice_noodles+pepper', TEMPLATES, BOOK)!.tags).toEqual(expect.arrayContaining(['quick', 'vegan', 'veggie']));
    expect(fromId('traybake:cod+potatoes+courgette', TEMPLATES, BOOK)!.tags).toContain('pescatarian');
    expect(fromId('bowl:chicken+rice+broccoli', TEMPLATES, BOOK)!.tags).toContain('high_protein');
  });
  it.each([
    ['vegan', [undefined]],
    ['vegetarian', [undefined, 'egg', 'dairy']],
    ['pescatarian', [undefined, 'egg', 'dairy', 'fish', 'shellfish']],
  ] as const)('%s: only allowed ingredients', (diet, ok) => {
    const list = generateRecipes(TEMPLATES, BOOK, { ...omni, diet });
    expect(list.length).toBeGreaterThan(20);
    for (const r of list) for (const a of animals(r.id)) expect(ok as readonly unknown[], r.id).toContain(a);
  });
  it('halal: never pork', () => expect(generateRecipes(TEMPLATES, BOOK, { ...omni, diet: 'halal' }).some((r) => r.choices.protein === 'pork')).toBe(false));
  it('allergies, dislikes and cooking time remove dishes', () => {
    const p: FoodPrefs = { ...omni, allergens: ['Gluten'], dislikes: ['salmon'], maxMinutes: 25 };
    for (const r of generateRecipes(TEMPLATES, BOOK, p)) {
      expect(r.minutes).toBeLessThanOrEqual(25);
      for (const i of r.items) expect(allowed(BOOK[i.ingredientId]!, p), `${r.id} ${i.ingredientId}`).toBe(true);
    }
  });
});

describe('swap (like HelloFresh: change the protein of a dish)', () => {
  const bowl = fromId('bowl:chicken+rice+broccoli', TEMPLATES, BOOK)!;
  it('swaps the protein and renames the dish', () => {
    const r = swap(bowl, 'protein', 'tofu', TEMPLATES, BOOK, omni);
    expect('recipe' in r && r.recipe.name).toBe('Tofu & rice bowl');
  });
  it("refuses what doesn't fit the user or the dish", () => {
    expect(swap(bowl, 'protein', 'chicken', TEMPLATES, BOOK, { ...omni, diet: 'vegan' })).toMatchObject({ refused: expect.stringContaining('diet') });
    expect(swap(bowl, 'protein', 'lentils', TEMPLATES, BOOK, omni)).toMatchObject({ refused: expect.stringContaining("doesn't go") });
  });
});

describe('ranking and the weekly menu', () => {
  it('every dish hits the meal calories for every user (calories first)', () => {
    for (const day of [{ kcal: 1500, proteinG: 110 }, { kcal: 3200, proteinG: 170 }]) {
      const t = mealTargets(day, 2)[1]!;
      for (const r of generateRecipes(TEMPLATES, BOOK, omni)) expect(Math.abs(portion(r, BOOK, t).gap.kcal), r.id).toBeLessThanOrEqual(t.kcal * 0.03);
    }
  });
  it('puts dishes that reach the protein target first', () => {
    const top = weekMenu(base).slice(0, 5);
    for (const m of top) expect(m.portion.gap.proteinG, m.recipe.id).toBeGreaterThan(-12);
  });
  it('is varied: at most 3 dishes per template and per protein', () => {
    const menu = weekMenu(base);
    expect(menu).toHaveLength(24);
    for (const t of TEMPLATES) expect(menu.filter((m) => m.recipe.templateId === t.id).length).toBeLessThanOrEqual(3);
    for (const p of new Set(menu.map((m) => m.recipe.choices.protein))) expect(menu.filter((m) => m.recipe.choices.protein === p).length).toBeLessThanOrEqual(3);
  });
  it('rotates from one week to the next, stable within a week', () => {
    const ids = (w: string) => weekMenu({ ...base, weekStart: w }).map((m) => m.recipe.id).join();
    expect(ids('2027-01-04')).toBe(ids('2027-01-04'));
    expect(ids('2027-01-04')).not.toBe(ids('2027-01-11'));
  });
  it('a 1-star dish never comes back; a 5-star dish moves up', () => {
    const first = weekMenu(base)[0]!.recipe.id;
    expect(weekMenu({ ...base, ratings: { [first]: 1 } }).some((m) => m.recipe.id === first)).toBe(false);
    const tenth = weekMenu(base)[9]!.recipe.id;
    expect(weekMenu({ ...base, ratings: { [tenth]: 5 } }).findIndex((m) => m.recipe.id === tenth)).toBeLessThan(9);
  });
});

describe('planning the week', () => {
  const plan = planWeek({ ...base, previousDinner: 'bowl:chicken+rice+broccoli' });
  it('7 dinners, never the same template two days running, a template or a protein at most twice', () => {
    expect(plan.dinners).toHaveLength(7);
    const t = plan.dinners.map((id) => id.split(':')[0]);
    t.forEach((x, d) => d > 0 && expect(x).not.toBe(t[d - 1]));
    expect(t[0]).not.toBe('bowl');
    for (const x of new Set(t)) expect(t.filter((y) => y === x).length).toBeLessThanOrEqual(2);
    const p = plan.dinners.map((id) => plan.recipes[id]!.choices.protein);
    for (const x of new Set(p)) expect(p.filter((y) => y === x).length).toBeLessThanOrEqual(2);
  });
  it("lunch is yesterday's dinner", () => expect(plan.lunches).toEqual(['bowl:chicken+rice+broccoli', ...plan.dinners.slice(0, 6)]));
  it('stays under budget, or says why not', () => {
    expect(plan.underBudget).toBe(true);
    const tight = planWeek({ ...base, budgetEur: 25 });
    expect(tight.underBudget).toBe(false);
    expect(tight.reason).toContain('over your €25 budget');
  });
  it('3 meals a day adds breakfasts; vegan plans are vegan', () => {
    const v = planWeek({ ...base, prefs: { ...omni, diet: 'vegan' }, mealsPerDay: 3 });
    expect(v.breakfasts).toHaveLength(7);
    for (const id of [...v.dinners, ...v.breakfasts]) for (const a of animals(id)) expect(a, id).toBeUndefined();
  });
  it('3 meals a day always has a breakfast, even when no breakfast template fits', () => {
    const strict = planWeek({ ...base, prefs: { ...omni, diet: 'vegan', allergens: ['Gluten', 'Soya'] }, mealsPerDay: 3 });
    expect(strict.breakfasts).toHaveLength(7);
    const gf = planWeek({ ...base, prefs: { ...omni, diet: 'vegetarian', allergens: ['Gluten'], dislikes: ['tofu'] }, mealsPerDay: 3 });
    expect(gf.breakfasts.every((id) => /gf_/.test(id))).toBe(true);
  });
  it('different users get different weeks', () => {
    const lifter = planWeek({ ...base, goal: 'muscle', day: { kcal: 3200, proteinG: 170 } });
    const veggie = planWeek({ ...base, prefs: { ...omni, diet: 'vegetarian' } });
    expect(lifter.dinners).not.toEqual(veggie.dinners);
  });
});

describe('household and fresh lunches', () => {
  it('a household buys more of every ingredient, and the budget is for all of them', () => {
    const one = planWeek(base), three = planWeek({ ...base, people: householdPortions(2, 2), budgetEur: 400 });
    expect(householdPortions(2, 2)).toBe(3.2);
    expect(householdPortions(0, 0)).toBe(1);
    expect(three.basketEur).toBeGreaterThan(one.basketEur * 2);
    const p = portion(fromId(one.dinners[0]!, TEMPLATES, BOOK)!, BOOK, mealTargets(base.day, 2)[1]!);
    expect(basket([p], BOOK, 2).rows[0]!.grams).toBe(basket([p], BOOK).rows.find((r) => r.ingredientId === basket([p], BOOK, 2).rows[0]!.ingredientId)!.grams * 2);
  });
  it('"fresh every day": lunches are other dishes, not yesterday\'s dinner', () => {
    const p = planWeek({ ...base, batchCook: false, budgetEur: 150 });
    expect(p.lunches).toHaveLength(7);
    for (const l of p.lunches) expect(p.dinners).not.toContain(l);
    const batch = planWeek(base);
    expect(batch.lunches.slice(1)).toEqual(batch.dinners.slice(0, 6));
  });
});
