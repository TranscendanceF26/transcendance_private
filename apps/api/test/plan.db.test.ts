// Owned by plan. The plan API's engine adapter against a real Postgres (migrated and seeded): `pnpm test:db`.
// Runs as a fresh user, deleted at the end. CI runs it after "Migrations apply on a clean database".
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/platform/prisma.service';
import { onboardingInput, type WeekMealPlanInput } from '@stepzero/contracts';
import type { OffFacts } from '@stepzero/engine';
import { PlanEngine } from '../src/plan/plan-engine';
import { addDays, mondayOf, today } from '../src/plan/dates';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { ShopProducts } from '../src/plan/shop-products';
import { Activity } from '../src/plan/activity';

// Open Food Facts stub: no network in tests. Values as Open Food Facts had them on 2026-12-08.
const OFF: Record<string, OffFacts> = {
  '3560071456702': { nutrition: { kcal: 327, proteinG: 25, fatG: 1.8, carbsG: 45, fibreG: 16 }, problem: null, allergens: [], nonVegan: false, nonVegetarian: false },
  '1234567890128': { nutrition: { kcal: 90, proteinG: 6, fatG: 4, carbsG: 7 }, problem: null, allergens: [], nonVegan: true, nonVegetarian: true },
};
const off = { facts: async (ean: string) => OFF[ean] ?? null } as unknown as OpenFoodFacts;
const db = new PrismaService();
const engine = new PlanEngine(db, new ShopProducts(db, off), new Activity(new EventEmitter2()));
const userId = randomUUID();
const day = today(), monday = mondayOf(day), nextMonday = addDays(monday, 7);

// Products the tests add as if Claude sent them: the products table is a cache, so clear them for a fresh run.
const CLAUDE_EANS = ['3560071456702', '3421557502446', '1234567890128'];
beforeAll(async () => {
  const added = { source: 'claude', ean: { in: CLAUDE_EANS } };
  await db.recipe.deleteMany({ where: { items: { some: { ingredient: added } } } });
  await db.ingredient.deleteMany({ where: added });
  await db.user.create({ data: { id: userId, email: `test-${userId}@stepzero.local`, displayName: 'Test' } });
});
afterAll(async () => {
  await db.user.delete({ where: { id: userId } });
  await db.$disconnect();
});

describe('plan engine on the database', () => {
  it('onboarding creates the profile, the first target and pre-prep', async () => {
    const r = await engine.onboard(userId, onboardingInput.parse({
      sex: 'f', birthYear: 1995, heightCm: 168, weightKg: 70, job: 'stand', goal: 'lose', usualSteps: 6000, diet: 'vegetarian',
      allergens: ['Gluten'], dislikes: ['tofu'], maxMinutes: 30, mealsPerDay: 3, weeklyBudgetEur: 90, store: null, trainingDays: [0, 2, 4],
    }));
    expect(r.journey[0]!.phase).toBe('pre_prep');
    expect(r.targets.kcal).toBeGreaterThan(1500);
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

  it('a week picked from the menu in the app is checked and saved', async () => {
    const meat = await engine.pickWeek(userId, { weekStart: nextMonday, dinners: Array(7).fill('bowl:chicken+rice+broccoli'), lunchRule: 'yesterday_dinner' });
    expect(meat).toMatchObject({ saved: false, refused: expect.stringContaining('Chicken') });
    const menu = (await engine.getMenu(userId, nextMonday)).slice(0, 7).map((m) => m.id);
    expect(await engine.pickWeek(userId, { weekStart: nextMonday, dinners: menu, lunchRule: 'yesterday_dinner' })).toMatchObject({ saved: true });
  });

  it('the meal brief gives Claude the calories of every meal and her food rules', async () => {
    const b = await engine.getMealBrief(userId, nextMonday);
    expect(b.meals.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(Math.abs(b.meals.reduce((s, m) => s + m.kcal, 0) - b.daily.kcal)).toBeLessThanOrEqual(2);
    expect(b).toMatchObject({ diet: 'vegetarian', allergens: ['Gluten'], dislikes: ['tofu'], budgetEur: 90 });
    expect(b.howTo.join(' ')).toContain('search_products');
  });

  // Products as the Carrefour MCP shows them (search_products: gtin, label, packaging, price).
  const P = {
    lentils: { ean: '3560071456702', name: "Lentilles Vertes CARREFOUR CLASSIC'", packaging: 'le paquet de 500g', priceEur: 1.75, animal: null },
    rice: { ean: '3560070837984', name: 'Riz Basmati Long CARREFOUR EXTRA', packaging: '1 kg e', priceEur: 2.75, animal: null },
    spinach: { ean: '3560070122257', name: "Epinards hachés CARREFOUR CLASSIC'", packaging: "le sachet d'1Kg", priceEur: 1.39, animal: null },
    coconut: { ean: '3560071574963', name: 'Lait de coco CARREFOUR', packaging: 'la brique de 200 ml', priceEur: 0.89, animal: null },
    skyr: { ean: '3033492056603', name: 'Skyr Nature DANONE', packaging: 'le pot de 825g', priceEur: 5.39, animal: 'dairy' as const, allergens: ['Milk'] },
    berries: { ean: '3560071449018', name: "Fruits Rouges CARREFOUR CLASSIC'", packaging: 'le sachet de 500g', priceEur: 3.89, animal: null },
    muesli: { ean: '3421557502446', name: 'Muesli Croustillant Avoine et Amande Sans Gluten Bio', packaging: 'le paquet de 500g', priceEur: 5.19, animal: null, allergens: ['Nuts'], nutrition: { kcal: 450, proteinG: 10, fatG: 18, carbsG: 58, fibreG: 7 } },
    halloumi: { ean: '5202877000786', name: 'Halloumi AOP SIMOS', packaging: 'la barquette de 250g', priceEur: 4.75, animal: 'dairy' as const, allergens: ['Milk'] },
    potatoes: { ean: '3523680497290', name: 'Pommes de terre SIMPL', packaging: "le filet d'1Kg", priceEur: 0.99, animal: null },
    courgette: { ean: '3523680490581', name: 'Courgette SIMPL', packaging: "le filet d'1Kg", priceEur: 2.59, animal: null },
    oil: { ean: '3560070854998', name: "Huile d'Olive Vierge Extra CARREFOUR EXTRA", packaging: "la bouteille d'1L", priceEur: 8.69, animal: null, pantry: true },
  };
  const recipes = [
    { key: 'dal', name: 'Green lentil dal', minutes: 30, steps: ['Simmer the lentils 25 minutes.', 'Cook the rice.', 'Stir in the spinach and coconut milk.'],
      items: [{ ean: P.lentils.ean, grams: 80, role: 'protein' as const }, { ean: P.rice.ean, grams: 70, role: 'carb' as const }, { ean: P.spinach.ean, grams: 150, role: 'fixed' as const }, { ean: P.coconut.ean, grams: 50, role: 'fixed' as const }] },
    { key: 'skyr', name: 'Skyr, berries and muesli', minutes: 5, steps: ['Top the skyr with the berries and muesli.'],
      items: [{ ean: P.skyr.ean, grams: 200, role: 'protein' as const }, { ean: P.muesli.ean, grams: 40, role: 'carb' as const }, { ean: P.berries.ean, grams: 100, role: 'fixed' as const }] },
    { key: 'tray', name: 'Halloumi traybake', minutes: 30, steps: ['Roast the potatoes 30 minutes.', 'Add the courgette and halloumi for the last 12 minutes.'],
      items: [{ ean: P.halloumi.ean, grams: 100, role: 'protein' as const }, { ean: P.potatoes.ean, grams: 250, role: 'carb' as const }, { ean: P.courgette.ean, grams: 200, role: 'fixed' as const }, { ean: P.oil.ean, grams: 8, role: 'fixed' as const }] },
  ];
  const week = (products: WeekMealPlanInput['products']): WeekMealPlanInput => ({
    weekStart: nextMonday, products, recipes,
    days: Array.from({ length: 7 }, (_, d) => ({ breakfast: 'skyr', lunch: 'dal', dinner: d % 2 ? 'dal' : 'tray' })),
  });
  const products = Object.values(P).map((x) => ({ allergens: [], pantry: false, ...x }));

  it("Claude's week: a product without nutrition anywhere, or that Open Food Facts says isn't vegetarian, is refused with what to do", async () => {
    const noData = products.map((x) => (x.ean === P.muesli.ean ? { ...x, nutrition: undefined } : x));
    const bolo = { ean: '1234567890128', name: 'Sauce tomate cuisinée', packaging: 'le pot de 400g', priceEur: 1.5, animal: null, allergens: [], pantry: false };
    const r = await engine.setWeekMealPlan(userId, week([...noData, bolo]));
    expect(r.saved).toBe(false);
    expect(r.problems.find((x) => x.ean === P.muesli.ean)?.reason).toContain('send it as nutrition');
    expect(r.problems.find((x) => x.ean === bolo.ean)?.reason).toContain('not vegetarian');
    const wrong = products.map((x) => (x.ean === P.muesli.ean ? { ...x, nutrition: { kcal: 45, proteinG: 10, fatG: 18, carbsG: 58 } } : x));
    expect((await engine.setWeekMealPlan(userId, week(wrong))).problems[0]!.reason).toContain('looks wrong');
  });

  it("Claude's week: real products are checked, every meal is sized to its calories, and the cart is EAN × packs", async () => {
    const r = await engine.setWeekMealPlan(userId, week(products));
    expect(r.problems).toEqual([]);
    expect(r.saved).toBe(true);
    expect(r.meals).toHaveLength(21);
    const brief = await engine.getMealBrief(userId, nextMonday);
    for (const m of r.meals) expect(Math.abs(m.kcal - brief.meals.find((x) => x.slot === m.slot)!.kcal), `${m.date} ${m.slot}`).toBeLessThanOrEqual(brief.meals[0]!.kcal * 0.04);
    expect(r.basketEur).toBeLessThanOrEqual(90);
    expect(r.cart.map((c) => c.ean)).toEqual(expect.arrayContaining([P.halloumi.ean, P.muesli.ean, P.lentils.ean]));
    expect(r.cart.every((c) => c.packs >= 1)).toBe(true);
    // Nutrition sources: the catalog row is reused for a known EAN, Open Food Facts for a new one, Claude's label when OFF has nothing.
    const rows = await db.ingredient.findMany({ where: { ean: { in: [P.rice.ean, P.lentils.ean, P.muesli.ean] } } });
    expect(Object.fromEntries(rows.map((x) => [x.ean, x.nutritionSource]))).toEqual({ [P.rice.ean]: 'openfoodfacts', [P.lentils.ean]: 'openfoodfacts', [P.muesli.ean]: 'claude' });
    expect(rows.find((x) => x.ean === P.rice.ean)!.id).toBe('rice');
    const list = await engine.getShoppingList(userId, nextMonday);
    expect(list.items.find((i) => i.ean === P.muesli.ean)).toMatchObject({ packaging: 'le paquet de 500g', packG: 500 });
    expect(list.totalEur).toBe(r.basketEur);
  });

  it('swapping a protein re-sizes the meal; a 1-star dish leaves the menu', async () => {
    const r = await engine.swapDish(userId, day, 'dinner', 'protein', 'chicken');
    expect(r.applied).toBe(false); // vegetarian
    const first = (await engine.getMenu(userId, day))[0]!.id;
    await db.recipe.upsert({ where: { id: first }, update: {}, create: { id: first, source: 'template', templateId: first.split(':')[0]!, name: 'x', subtitle: '', minutes: 20, steps: [], utensils: [], tags: [] } });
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
    // Claude's recipes are re-sized from what was stored, no Claude needed.
    const nextWeek = await db.meal.findMany({ where: { userId, date: new Date(`${nextMonday}T00:00:00Z`) } });
    expect(Math.abs(nextWeek.reduce((s, m) => s + m.kcal, 0) - after.kcal)).toBeLessThanOrEqual(after.kcal * 0.04);
    expect((await engine.runDailyDecision(userId, day)).reason).toContain('72 h');
  });

  it('proposed changes: refused under the floor, applied otherwise, all recorded', async () => {
    const r = await engine.proposeChanges(userId, [{ kind: 'kcal_target', kcal: 1000, reason: 'test' }, { kind: 'set_reps', exerciseId: 'hip-thrust', sets: 4, repsMin: 8, repsMax: 12, loadKg: null }]);
    expect(r.map((x) => x.applied)).toEqual([false, true]);
    expect(r[0]!.reason).toContain('safe minimum');
    expect(await db.engineDecision.count({ where: { userId, kind: 'proposed_change' } })).toBe(2);
  });
});
