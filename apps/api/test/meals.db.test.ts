// Owned by plan. My meals: the week (filled on first open for this week, empty for next week until planned), one meal
// with its grams and swaps, clearing a week, a household's groceries and "fresh every day". `pnpm test:db`.
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, describe, expect, it } from 'vitest';
import { onboardingInput } from '@stepzero/contracts';
import { PrismaService } from '../src/platform/prisma.service';
import { Activity } from '../src/plan/activity';
import { addDays, mondayOf, today } from '../src/plan/dates';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { PlanEngine } from '../src/plan/plan-engine';
import { ShopProducts } from '../src/plan/shop-products';

const db = new PrismaService();
const engine = new PlanEngine(db, new ShopProducts(db, { facts: async () => null } as unknown as OpenFoodFacts), new Activity(new EventEmitter2()));
const thisWeek = mondayOf(today()), nextWeek = addDays(thisWeek, 7);
const users: string[] = [];

async function user(answers: Record<string, unknown> = {}) {
  const id = randomUUID();
  users.push(id);
  await db.user.create({ data: { id, email: `test-${id}@stepzero.local`, displayName: 'Test' } });
  await engine.onboard(id, onboardingInput.parse({
    sex: 'm', birthYear: 1990, heightCm: 180, weightKg: 85, job: 'desk', goal: 'lose', usualSteps: 7000, diet: 'omnivore',
    allergens: [], dislikes: [], maxMinutes: 45, mealsPerDay: 2, weeklyBudgetEur: 150, store: null, trainingDays: [0, 2, 4], ...answers,
  }));
  return id;
}

afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});

describe('My meals', () => {
  it('this week is planned, next week is empty until the quick plan; only a week not started can be cleared', async () => {
    const u = await user();
    const w = await engine.getMealsWeek(u, today());
    expect(w).toMatchObject({ weekStart: thisWeek, planned: true, by: 'engine', showNumbers: true });
    expect(w.days).toHaveLength(7);
    expect(w.days[6]!.meals.map((m) => m.slot)).toEqual(['lunch', 'dinner']);
    expect(w.basket!.totalEur).toBeGreaterThan(0);
    expect(await engine.getMealsWeek(u, nextWeek)).toMatchObject({ planned: false, by: null, basket: null });
    await engine.generateWeek(u, nextWeek);
    expect((await engine.getMealsWeek(u, nextWeek)).planned).toBe(true);
    expect((await engine.clearWeek(u, nextWeek)).removed).toBe(14);
    expect((await engine.getMealsWeek(u, nextWeek)).planned).toBe(false);
    await expect(engine.clearWeek(u, thisWeek)).rejects.toThrow("hasn't started");
  });

  it('one meal: grams, nutrition, steps, swaps that fit; a swap changes the dish', async () => {
    const u = await user({ dislikes: ['tofu'] });
    const day = (await engine.getMealsWeek(u, today())).days[0]!;
    const m = await engine.getMealDetail(u, day.date, 'dinner');
    expect(m.name).toBe(day.meals.find((x) => x.slot === 'dinner')!.name);
    expect(m.steps.length).toBeGreaterThan(1);
    expect(m.ingredients.every((i) => i.grams > 0)).toBe(true);
    expect(m.nutrition.carbsG + m.nutrition.fatG).toBeGreaterThan(0);
    expect(m.share).toBeGreaterThan(0.3);
    for (const s of m.swaps) expect(s.options.map((o) => o.ingredientId)).not.toContain('tofu');
    const s = m.swaps[0]!, other = s.options.find((o) => o.ingredientId !== s.current)!;
    const r = await engine.swapDish(u, day.date, 'dinner', s.key, other.ingredientId);
    expect(r.applied).toBe(true);
    expect((await engine.getMealDetail(u, day.date, 'dinner')).recipeId).not.toBe(m.recipeId);
  });

  it('a household buys for everyone; "fresh every day" never serves yesterday\'s dinner at lunch', async () => {
    const solo = await user(), family = await user({ adults: 2, kids: 2, weeklyBudgetEur: 400, batchCook: false });
    const a = await engine.getShoppingList(solo, today()), b = await engine.getShoppingList(family, today());
    expect(a.people).toBe(1);
    expect(b.people).toBe(3.2);
    expect(b.totalEur).toBeGreaterThan(a.totalEur);
    const w = await engine.getMealsWeek(family, today());
    expect(w.batchCook).toBe(false);
    for (let d = 1; d < 7; d++) expect(w.days[d]!.meals.find((m) => m.slot === 'lunch')!.recipeId).not.toBe(w.days[d - 1]!.meals.find((m) => m.slot === 'dinner')!.recipeId);
  });
});
