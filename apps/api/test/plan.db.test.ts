// Owned by plan. The plan API's engine adapter against a real Postgres (migrated and seeded): `pnpm test:db`.
// Runs as a fresh user, deleted at the end. CI runs it after "Migrations apply on a clean database".
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/platform/prisma.service';
import { PlanEngine } from '../src/plan/plan-engine';
import { addDays, mondayOf, today } from '../src/plan/dates';

const db = new PrismaService();
const engine = new PlanEngine(db);
const userId = randomUUID();
const day = today(), monday = mondayOf(day), nextMonday = addDays(monday, 7);

beforeAll(async () => {
  await db.user.create({ data: { id: userId, email: `test-${userId}@stepzero.local`, displayName: 'Test' } });
});
afterAll(async () => {
  await db.user.delete({ where: { id: userId } });
  await db.$disconnect();
});

describe('plan engine on the database', () => {
  it('onboarding creates the profile, the first target and pre-prep', async () => {
    const r = await engine.onboard(userId, {
      sex: 'f', birthYear: 1995, heightCm: 168, weightKg: 70, job: 'stand', goal: 'lose', usualSteps: 6000, diet: 'vegetarian',
      allergens: ['Gluten'], dislikes: ['tofu'], maxMinutes: 30, mealsPerDay: 3, weeklyBudgetEur: 90, store: null, trainingDays: [0, 2, 4],
    });
    expect(r.phase).toBe('pre_prep');
    expect(r.kcal).toBeGreaterThan(1500);
    expect(r.stepCap).toBe(8000);
  });

  it("today's plan fills the week with dishes that fit her (vegetarian, no gluten, no tofu) and hit the calories", async () => {
    const plan = await engine.getTodayPlan(userId, day);
    expect(plan.meals.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'dinner']);
    const total = plan.meals.reduce((s, m) => s + m.kcal, 0);
    expect(Math.abs(total - plan.targets.kcal)).toBeLessThanOrEqual(plan.targets.kcal * 0.03);
    const ids = plan.meals.flatMap((m) => m.ingredients.map((i) => i.ingredientId));
    const ings = await db.ingredient.findMany({ where: { id: { in: ids } } });
    for (const i of ings) {
      expect(['meat', 'pork', 'poultry', 'fish', 'shellfish'], i.id).not.toContain(i.animal);
      expect(i.allergens, i.id).not.toContain('Gluten');
      expect(i.id).not.toBe('tofu');
    }
  });

  it('the menu, the shopping list and the review answer', async () => {
    expect((await engine.getMenu(userId, day)).length).toBeGreaterThan(5);
    const list = await engine.getShoppingList(userId, day);
    expect(list.items.length).toBeGreaterThan(3);
    expect(list.totalEur).toBeLessThanOrEqual(90);
    expect((await engine.getWeekReview(userId, day)).steps.weeklyTarget).toBe(56000);
  });

  it('a week picked by Claude is checked: a dish against her diet is refused, a valid week is saved', async () => {
    const meat = await engine.setWeekMealPlan(userId, { weekStart: nextMonday, dinners: Array(7).fill('bowl:chicken+rice+broccoli'), lunchRule: 'yesterday_dinner' });
    expect(meat.saved).toBe(false);
    expect(meat.refused).toContain('Chicken breast');
    const menu = (await engine.getMenu(userId, nextMonday)).slice(0, 7).map((m) => m.id);
    const ok = await engine.setWeekMealPlan(userId, { weekStart: nextMonday, dinners: menu, lunchRule: 'yesterday_dinner' });
    expect(ok).toMatchObject({ saved: true });
  });

  it('swapping a protein re-sizes the meal; a 1-star dish leaves the menu', async () => {
    const r = await engine.swapDish(userId, day, 'dinner', 'protein', 'chicken');
    expect(r.applied).toBe(false); // vegetarian
    const first = (await engine.getMenu(userId, day))[0]!.id;
    await db.generatedRecipe.upsert({ where: { id: first }, update: {}, create: { id: first, templateId: first.split(':')[0]!, name: 'x', subtitle: '', choices: {}, tags: [] } });
    await engine.rateDish(userId, first, 1);
    expect((await engine.getMenu(userId, day)).map((m) => m.id)).not.toContain(first);
  });

  it('nightly decision: a flat week in pre-prep adds 200 kcal and re-sizes the coming meals', async () => {
    for (let i = 6; i >= 0; i--) await engine.logWeight(userId, addDays(day, -i), 70);
    await db.nutritionTarget.updateMany({ where: { userId }, data: { validFrom: new Date(Date.now() - 4 * 86_400_000) } });
    await db.phase.updateMany({ where: { userId }, data: { startedAt: new Date(Date.now() - 5 * 86_400_000) } });
    const before = await engine.target(userId);
    const d = await engine.runDailyDecision(userId, day);
    expect(d).toMatchObject({ phase: 'pre_prep', kcalDelta: 200 });
    const after = await engine.target(userId);
    expect(after.carbsG - before.carbsG).toBe(50);
    const tomorrow = await db.meal.findMany({ where: { userId, date: new Date(`${addDays(day, 1)}T00:00:00Z`) } });
    if (tomorrow.length) expect(tomorrow.reduce((s, m) => s + m.kcalTarget, 0)).toBeGreaterThan(before.kcal + 150);
    expect((await engine.runDailyDecision(userId, day)).reason).toContain('72 h');
  });

  it('proposed changes: refused under the floor, applied otherwise, all recorded', async () => {
    const r = await engine.proposeChanges(userId, [{ kind: 'kcal_target', kcal: 1000, reason: 'test' }, { kind: 'set_reps', exerciseId: 'hip-thrust', sets: 4, repsMin: 8, repsMax: 12, loadKg: null }]);
    expect(r.map((x) => x.applied)).toEqual([false, true]);
    expect(r[0]!.reason).toContain('safe minimum');
    expect(await db.engineDecision.count({ where: { userId, kind: 'proposed_change' } })).toBe(2);
  });
});
