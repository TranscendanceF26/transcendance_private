// Owned by plan. Settings > "Your plan": meals per day, budget, weight and what the coach remembers.
// Against a real Postgres (migrated and seeded): `pnpm test:db`. Runs as a fresh user, deleted at the end.
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboardingInput, planSettingsInput } from '@stepzero/contracts';
import { PrismaService } from '../src/platform/prisma.service';
import { Activity } from '../src/plan/activity';
import { today } from '../src/plan/dates';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { PlanEngine } from '../src/plan/plan-engine';
import { ShopProducts } from '../src/plan/shop-products';

const db = new PrismaService();
const engine = new PlanEngine(db, new ShopProducts(db, { facts: async () => null } as unknown as OpenFoodFacts), new Activity(new EventEmitter2()));
const userId = randomUUID(), other = randomUUID();

beforeAll(async () => {
  for (const id of [userId, other]) await db.user.create({ data: { id, email: `test-${id}@stepzero.local`, displayName: 'Test' } });
  for (const id of [userId, other]) {
    await engine.onboard(id, onboardingInput.parse({
      sex: 'm', birthYear: 1994, heightCm: 178, weightKg: 80, job: 'desk', goal: 'muscle', usualSteps: 9000, diet: 'omnivore',
      allergens: [], dislikes: [], maxMinutes: 45, mealsPerDay: 2, weeklyBudgetEur: 120, store: null, trainingDays: [0, 2, 4],
    }));
  }
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [userId, other] } } });
  await db.$disconnect();
});

describe('your plan settings', () => {
  it('reads what onboarding saved, with the weight and no notes', async () => {
    const s = await engine.getSettings(userId);
    expect(s).toMatchObject({ mealsPerDay: 2, weeklyBudgetEur: 120, notes: [] });
    expect(s.weightKg).toBe(80);
  });

  it('changes meals per day and the budget, each on its own', async () => {
    expect(await engine.updateSettings(userId, { mealsPerDay: 3 })).toMatchObject({ mealsPerDay: 3, weeklyBudgetEur: 120 });
    expect(await engine.updateSettings(userId, { weeklyBudgetEur: 95.5 })).toMatchObject({ mealsPerDay: 3, weeklyBudgetEur: 95.5 });
  });

  it('shows the latest weigh-in', async () => {
    await engine.logWeight(userId, today(), 78.4);
    expect((await engine.getSettings(userId)).weightKg).toBe(78.4);
  });

  it('lists the notes the coach remembers and forgets one, only for its owner', async () => {
    await engine.addContextNote(userId, 'Left knee hurts on lunges', 'chat');
    const [n] = (await engine.getSettings(userId)).notes;
    expect(n?.text).toBe('Left knee hurts on lunges');
    await expect(engine.forgetNote(other, n!.id)).rejects.toThrow();
    await engine.forgetNote(userId, n!.id);
    expect((await engine.getSettings(userId)).notes).toEqual([]);
    await expect(engine.forgetNote(userId, n!.id)).rejects.toThrow();
  });

  it('refuses out-of-range or empty changes', () => {
    for (const bad of [{}, { mealsPerDay: 4 }, { mealsPerDay: 0 }, { weeklyBudgetEur: 5 }, { weeklyBudgetEur: 900 }]) expect(planSettingsInput.safeParse(bad).success).toBe(false);
    expect(planSettingsInput.safeParse({ mealsPerDay: 1 }).success).toBe(true);
  });
});
