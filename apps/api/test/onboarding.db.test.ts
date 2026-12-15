// Owned by plan. Onboarding with every answer of the app's 17 questions, against a real Postgres (migrated and seeded):
// `pnpm test:db`. Runs as fresh users, deleted at the end.
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboardingInput, type OnboardingAnswers } from '@stepzero/contracts';
import { PrismaService } from '../src/platform/prisma.service';
import { Activity } from '../src/plan/activity';
import { mondayOf, today } from '../src/plan/dates';
import { familyIds } from '../src/plan/onboarding';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { PlanEngine } from '../src/plan/plan-engine';
import { ShopProducts } from '../src/plan/shop-products';

const db = new PrismaService();
const engine = new PlanEngine(db, new ShopProducts(db, { facts: async () => null } as unknown as OpenFoodFacts), new Activity(new EventEmitter2()));
const sam = randomUUID(), lea = randomUUID();

const answers: OnboardingAnswers = {
  goal: 'lose', sex: 'm', birthYear: 1996, heightCm: 182, weightKg: 88, usualSteps: 5500, job: 'desk', sleepH: 7,
  experience: 2, place: 'basic', trainingDays: [0, 2, 4], sessionMin: 45, priorities: ['back', 'glutes'], pain: ['knee'],
  mealsPerDay: 2, diet: 'omnivore', avoid: ['shellfish', 'pork'], proteins: { beef: -1, chicken: 1 }, dinners: { curry: 1, salad: -1 }, flavours: { spicy: 1 },
  maxMinutes: 30, batchCook: false, adults: 2, kids: 1, weeklyBudgetEur: 110, shop: 'drive', store: null,
  health: { adult: true, medicalCondition: false, eatingDisorder: 'no', consent: true, terms: true },
};

beforeAll(async () => {
  await db.user.createMany({ data: [sam, lea].map((id) => ({ id, email: `test-${id}@stepzero.local`, displayName: 'Test' })) });
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [sam, lea] } } });
  await db.$disconnect();
});

describe('onboarding with the app answers', () => {
  it('saves every answer, turns the food tiles into allergens and dislikes, and builds the first week', async () => {
    const r = await engine.onboard(sam, onboardingInput.parse(answers));
    expect(r.showNumbers).toBe(true);
    expect(r.journey.map((j) => j.phase)).toEqual(['pre_prep', 'deficit_down', 'reverse', 'step_zero', 'lean_bulk', 'reset', 'lean_bulk']);
    expect(r.targets.kcal).toBeGreaterThan(1800);
    expect(r.dinners.length).toBeGreaterThanOrEqual(1);
    expect(r.dinners.every((d) => d.date >= mondayOf(today()))).toBe(true);
    expect(r.basketEur).toBeGreaterThan(0);
    expect(r.budgetEur).toBe(110);

    const p = await db.profile.findUniqueOrThrow({ where: { userId: sam } });
    expect(p).toMatchObject({ place: 'basic', sessionMin: 45, experience: 2, priorities: ['back', 'glutes'], pain: ['knee'], batchCook: false, adults: 2, kids: 1, shop: 'drive', noNumbers: false, medicalCondition: false });
    expect(Number(p.sleepH)).toBe(7);
    expect(p.healthConsentAt).toBeInstanceOf(Date);
    expect(p.allergens).toEqual(expect.arrayContaining(['Crustaceans', 'Molluscs']));
    expect(p.dislikes).toEqual(expect.arrayContaining(familyIds('beef')));
    expect(familyIds('beef')).toEqual(expect.arrayContaining(['beef', 'steak']));

    const notes = await db.contextNote.findMany({ where: { userId: sam, source: 'onboarding' } });
    expect(notes.map((n) => n.type).sort()).toEqual(['injury', 'meal_feedback', 'meal_feedback']);
    expect(notes.find((n) => n.text.startsWith('Likes'))!.text).toBe("Likes: chicken, curry, spicy. Doesn't want: beef, salad.");
    // Claude's meal brief reads them
    const brief = await engine.getMealBrief(sam, today());
    expect(brief.feedback).toEqual(expect.arrayContaining([expect.stringContaining('Likes: chicken')]));
    expect(brief.showNumbers).toBe(true);

    const meals = await db.meal.findMany({ where: { userId: sam }, include: { ingredients: { include: { ingredient: true } } } });
    const used = meals.flatMap((m) => m.ingredients.map((i) => i.ingredient));
    for (const i of used) {
      expect(['beef', 'steak'], i.id).not.toContain(i.id);
      expect(i.allergens, i.id).not.toContain('Crustaceans');
    }
  });

  it('after an eating-disorder "yes": the same program as everyone else (numbers shown, a fat-loss phase planned)', async () => {
    const r = await engine.onboard(lea, onboardingInput.parse({ ...answers, goal: 'lose', health: { ...answers.health, eatingDisorder: 'yes' } }));
    expect(r.showNumbers).toBe(true);
    expect(r.journey.map((j) => j.phase)).toContain('deficit_down');
    expect((await db.profile.findUniqueOrThrow({ where: { userId: lea } })).noNumbers).toBe(false);
    expect((await engine.getMealBrief(lea, today())).showNumbers).toBe(true);
    expect((await engine.getProgress(lea, today(), today())).showNumbers).toBe(true);
  });

  it('refuses without the adult check and both consents', () => {
    const bad = (h: object) => onboardingInput.safeParse({ ...answers, health: { ...answers.health, ...h } }).success;
    expect(bad({ adult: false })).toBe(false);
    expect(bad({ consent: false })).toBe(false);
    expect(bad({ terms: false })).toBe(false);
    expect(onboardingInput.safeParse({ ...answers, priorities: ['back', 'glutes', 'arms', 'chest'] }).success).toBe(false);
  });

  it('doing onboarding again starts a fresh plan, notes included', async () => {
    await engine.onboard(sam, onboardingInput.parse({ ...answers, proteins: {}, dinners: {}, flavours: {}, pain: [], batchCook: true }));
    expect(await db.contextNote.count({ where: { userId: sam } })).toBe(0);
  });
});
