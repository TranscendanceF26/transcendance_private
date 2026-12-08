// Owned by plan. The real EnginePort: reads the user's data with Prisma, asks packages/engine, stores the result.
// Every number comes from the engine; this file only loads, maps and saves.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ChangeResult, EnginePort, MenuDish, OnboardingInput, PlannedExercise, PlannedMeal, ProposedChange, RecipeFilter, RecipeSummary,
  ShoppingList, TodayPlan, WeekMealPlanInput, WeekMealPlanResult, WeekReview,
} from '@stepzero/contracts';
import {
  RULES, allowed, applyKcalChange, basket, decide, entryKcal, fromId, kcalFloor, macrosFor, mealTargets, nextSession, planWeek, portion,
  rankDishes, stepsPerRemainingDay, swap, validateChange, weekMenu, weightTrend,
  type FoodPrefs, type GeneratedRecipe, type Goal, type IngredientBook, type MenuInput, type Phase as PhaseName, type Portion, type RecipeTemplate, type Role,
} from '@stepzero/engine';
import { PrismaService } from '../platform/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { addDays, iso, mondayOf, toDate, today, weekDays, weekday } from './dates';
import { bodyOf, onboardingRecords } from './onboarding';

const SLOTS = { 1: ['dinner'], 2: ['lunch', 'dinner'], 3: ['breakfast', 'lunch', 'dinner'] } as const;
const GYM_ORDER = ['gym-u1', 'gym-l1', 'gym-u2', 'gym-l2', 'gym-fb'];
const n = (x: unknown) => (x === null || x === undefined ? null : Number(x));

@Injectable()
export class PlanEngine implements EnginePort {
  constructor(private readonly db: PrismaService) {}

  // ---------- loading ----------

  /** Ingredients and active templates, as engine inputs. */
  async catalog(): Promise<{ book: IngredientBook; templates: RecipeTemplate[] }> {
    const [ings, tpls] = await Promise.all([this.db.ingredient.findMany(), this.db.recipeTemplate.findMany({ where: { active: true } })]);
    const book: IngredientBook = Object.fromEntries(ings.map((i) => [i.id, {
      id: i.id, name: i.name, label: i.label, noun: i.noun ?? undefined, kind: i.kind as never, animal: (i.animal ?? undefined) as never,
      allergens: i.allergens, kcal: Number(i.kcal), proteinG: Number(i.proteinG), fatG: Number(i.fatG), carbsG: Number(i.carbsG),
      packG: i.packG, packEur: Number(i.packEur), pantry: i.pantry, cook: i.cook ?? undefined,
    }]));
    const templates = tpls.map((t) => ({
      id: t.id, meal: t.meal as 'main' | 'breakfast', name: t.name, subtitle: t.subtitle, minutes: t.minutes, difficulty: t.difficulty as 'Easy' | 'Medium',
      slots: t.slots as never, fixed: t.fixed as { ingredientId: string; grams: number; role: Role }[], steps: t.steps as string[], utensils: t.utensils,
    }));
    return { book, templates };
  }

  async profile(userId: string) {
    const p = await this.db.profile.findUnique({ where: { userId } });
    if (!p) throw new NotFoundException('No plan yet: finish onboarding first.');
    return p;
  }

  async target(userId: string) {
    const t = await this.db.nutritionTarget.findFirst({ where: { userId }, orderBy: { validFrom: 'desc' } });
    if (!t) throw new NotFoundException('No calorie target yet: finish onboarding first.');
    return t;
  }

  private prefs(p: Awaited<ReturnType<PlanEngine['profile']>>): FoodPrefs {
    return { diet: p.diet, allergens: p.allergens, dislikes: p.dislikes, maxMinutes: p.maxMinutes };
  }

  private async menuInput(userId: string, weekStart: string, prefs?: Partial<FoodPrefs>): Promise<MenuInput> {
    const [p, t, cat, ratings] = await Promise.all([this.profile(userId), this.target(userId), this.catalog(), this.db.recipeRating.findMany({ where: { userId } })]);
    return {
      ...cat, prefs: { ...this.prefs(p), ...prefs }, goal: p.goal as Goal, day: { kcal: t.kcal, proteinG: t.proteinG },
      mealsPerDay: p.mealsPerDay as 1 | 2 | 3, budgetEur: Number(p.weeklyBudgetEur), weekStart,
      ratings: Object.fromEntries(ratings.map((r) => [r.recipeId, r.stars])),
    };
  }

  private async latestWeight(userId: string): Promise<number> {
    const w = await this.db.dailyLog.findFirst({ where: { userId, weightKg: { not: null } }, orderBy: { date: 'desc' } });
    if (!w?.weightKg) throw new NotFoundException('No weigh-in yet.');
    return Number(w.weightKg);
  }

  // ---------- onboarding ----------

  async onboard(userId: string, a: OnboardingInput) {
    const { templates, book } = await this.catalog();
    const r = onboardingRecords(userId, a, today());
    const ok = templates.filter((t) => t.meal === 'main').length > 0 && Object.keys(book).length > 0;
    if (!ok) throw new BadRequestException('The food catalog is empty: run the seed.');
    await this.db.$transaction(async (tx) => {
      await tx.profile.deleteMany({ where: { userId } }); // re-doing onboarding starts a fresh plan
      await tx.profile.create({ data: r.profile });
      await tx.dailyLog.create({ data: r.weighIn });
      await tx.phase.create({ data: r.phase });
      await tx.nutritionTarget.create({ data: r.target });
      await tx.engineDecision.create({ data: r.decision });
    });
    return { kcal: r.target.kcal, proteinG: r.target.proteinG, stepCap: r.profile.stepCap, phase: 'pre_prep', reason: r.decision.reason };
  }

  // ---------- today ----------

  async getTodayPlan(userId: string, date: string): Promise<TodayPlan> {
    const [p, t] = await Promise.all([this.profile(userId), this.target(userId)]);
    const monday = mondayOf(date);
    const stepsDone = await this.db.dailyLog.aggregate({ where: { userId, date: { gte: toDate(monday), lt: toDate(date) } }, _sum: { steps: true } });
    if (!(await this.db.meal.count({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } } })))
      await this.generateWeek(userId, monday); // like a meal kit: the week is filled for you if you didn't pick
    return {
      date,
      targets: {
        kcal: t.kcal, proteinG: t.proteinG, fatG: t.fatG, carbsG: t.carbsG, fibreG: t.fibreG,
        steps: stepsPerRemainingDay(p.stepCap, stepsDone._sum.steps ?? 0, 7 - weekday(date)),
      },
      workout: await this.workoutFor(userId, date, p.trainingDays),
      meals: await this.mealsOn(userId, date),
    };
  }

  private async mealsOn(userId: string, date: string): Promise<PlannedMeal[]> {
    const meals = await this.db.meal.findMany({ where: { userId, date: toDate(date) }, include: { recipe: true, ingredients: { include: { ingredient: true } } } });
    const order = { breakfast: 0, lunch: 1, dinner: 2 };
    return meals.sort((a, b) => order[a.slot] - order[b.slot]).map((m) => ({
      slot: m.slot, recipeId: m.recipeId, name: m.recipe.name, kcal: m.kcal, proteinG: m.proteinG,
      ingredients: m.ingredients.map((i) => ({ ingredientId: i.ingredientId, name: i.ingredient.name, grams: i.grams })),
    }));
  }

  // ---------- meals ----------

  /** The ranked menu to browse this week (like HelloFresh's weekly menu). */
  async getMenu(userId: string, weekStart: string): Promise<MenuDish[]> {
    return weekMenu(await this.menuInput(userId, mondayOf(weekStart))).map((m) => ({
      id: m.recipe.id, name: m.recipe.name, subtitle: m.recipe.subtitle, minutes: m.recipe.minutes, tags: m.recipe.tags,
      kcal: m.portion.kcal, proteinG: m.portion.proteinG, costEur: m.costEur,
    }));
  }

  async listRecipes(userId: string, filter: RecipeFilter): Promise<RecipeSummary[]> {
    const i = await this.menuInput(userId, mondayOf(today()), {
      ...(filter.maxMinutes ? { maxMinutes: filter.maxMinutes } : {}),
      ...(filter.diet ? { diet: filter.diet as FoodPrefs['diet'] } : {}),
    });
    i.prefs.dislikes = [...i.prefs.dislikes, ...(filter.exclude ?? [])];
    const photos = new Set((await this.db.recipeMedia.findMany({ select: { templateId: true, proteinId: true } })).map((m) => `${m.templateId}:${m.proteinId}`));
    return rankDishes(i, 'main').slice(0, 50).map((m) => ({
      id: m.recipe.id, name: m.recipe.name, subtitle: m.recipe.subtitle, minutes: m.recipe.minutes, tags: m.recipe.tags,
      costPerPortionEur: m.costEur, hasPhoto: photos.has(`${m.recipe.templateId}:${m.recipe.choices.protein}`),
    }));
  }

  /** The engine picks the week (dinners, lunch = yesterday's dinner, breakfasts) and saves it with grams. */
  async generateWeek(userId: string, weekStart: string) {
    const monday = mondayOf(weekStart);
    const input = await this.menuInput(userId, monday);
    const prev = await this.db.meal.findFirst({ where: { userId, date: toDate(addDays(monday, -1)), slot: 'dinner' } });
    const plan = planWeek({ ...input, previousDinner: prev?.recipeId ?? null });
    await this.saveWeek(userId, monday, input, { dinners: plan.dinners, lunches: plan.lunches, breakfasts: plan.breakfasts }, plan.recipes, 'engine');
    await this.db.engineDecision.create({ data: { userId, kind: 'week_plan', after: { weekStart: monday, dinners: plan.dinners }, reason: plan.reason } });
    return { weekStart: monday, dinners: plan.dinners.map((id) => plan.recipes[id]!.name), basketEur: plan.basketEur, underBudget: plan.underBudget, reason: plan.reason };
  }

  /** Dinners picked by the user or their Claude; the engine checks each dish fits and sizes it. */
  async setWeekMealPlan(userId: string, input: WeekMealPlanInput): Promise<WeekMealPlanResult> {
    const monday = mondayOf(input.weekStart);
    const mi = await this.menuInput(userId, monday);
    const recipes: Record<string, GeneratedRecipe> = {};
    const ids = [...input.dinners, ...(input.lunches ?? [])];
    for (const id of ids) {
      const r = fromId(id, mi.templates, mi.book);
      if (!r) return { saved: false, dailyKcal: mi.day.kcal, dailyProteinG: mi.day.proteinG, basketEur: 0, refused: `${id} isn't a dish from the menu.` };
      const bad = r.items.find((x) => !allowed(mi.book[x.ingredientId]!, mi.prefs));
      if (bad) return { saved: false, dailyKcal: mi.day.kcal, dailyProteinG: mi.day.proteinG, basketEur: 0, refused: `${r.name} has ${mi.book[bad.ingredientId]!.name}, which doesn't fit your diet, allergies or dislikes.` };
      recipes[id] = r;
    }
    const prev = await this.db.meal.findFirst({ where: { userId, date: toDate(addDays(monday, -1)), slot: 'dinner' } });
    if (prev) recipes[prev.recipeId] ??= fromId(prev.recipeId, mi.templates, mi.book) ?? undefined!;
    const lunches = mi.mealsPerDay < 2 ? [] : input.lunchRule === 'explicit' && input.lunches ? input.lunches
      : input.lunchRule === 'same_as_dinner' ? input.dinners : [prev?.recipeId && recipes[prev.recipeId] ? prev.recipeId : input.dinners[0]!, ...input.dinners.slice(0, 6)];
    const old = await this.db.meal.findMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) }, slot: 'breakfast' } });
    const breakfasts = mi.mealsPerDay === 3 ? weekDays(monday).map((d) => old.find((m) => iso(m.date) === d)?.recipeId ?? planWeek(mi).breakfasts[0]!) : [];
    for (const b of breakfasts) recipes[b] ??= fromId(b, mi.templates, mi.book)!;
    const weekPlan = { dinners: input.dinners, lunches, breakfasts };
    const eur = basket(this.sizeWeek(mi, weekPlan, recipes).map((m) => m.portion), mi.book).totalEur;
    if (eur > mi.budgetEur)
      return { saved: false, dailyKcal: mi.day.kcal, dailyProteinG: mi.day.proteinG, basketEur: eur, refused: `€${eur.toFixed(2)} of groceries: over your €${mi.budgetEur} budget. Swap a dish for a cheaper one.` };
    await this.saveWeek(userId, monday, mi, weekPlan, recipes, 'claude');
    await this.db.engineDecision.create({ data: { userId, kind: 'week_plan', after: { weekStart: monday, dinners: input.dinners, by: 'claude' }, reason: `Week planned: €${eur.toFixed(2)} of groceries.` } });
    return { saved: true, dailyKcal: mi.day.kcal, dailyProteinG: mi.day.proteinG, basketEur: eur };
  }

  /** Sizes every meal of a week for the user's targets: what saveWeek stores and what the basket counts. */
  private sizeWeek(mi: MenuInput, week: { dinners: string[]; lunches: string[]; breakfasts: string[] }, recipes: Record<string, GeneratedRecipe>) {
    const t = mealTargets(mi.day, mi.mealsPerDay);
    const slotTarget = { breakfast: t[0]!, lunch: t[t.length - 2] ?? t[0]!, dinner: t[t.length - 1]! };
    const out: { date: string; slot: 'breakfast' | 'lunch' | 'dinner'; recipeId: string; target: { kcal: number; proteinG: number }; portion: Portion }[] = [];
    for (const [d, date] of weekDays(mondayOf(mi.weekStart)).entries())
      for (const slot of SLOTS[mi.mealsPerDay]) {
        const id = slot === 'dinner' ? week.dinners[d] : slot === 'lunch' ? week.lunches[d] : week.breakfasts[d];
        if (id) out.push({ date, slot, recipeId: id, target: slotTarget[slot], portion: portion(recipes[id]!, mi.book, slotTarget[slot]) });
      }
    return out;
  }

  private async saveWeek(userId: string, monday: string, mi: MenuInput, week: { dinners: string[]; lunches: string[]; breakfasts: string[] }, recipes: Record<string, GeneratedRecipe>, pickedBy: string) {
    const meals = this.sizeWeek(mi, week, recipes);
    await this.db.$transaction(async (tx) => {
      for (const r of Object.values(recipes)) await this.saveRecipe(tx, r);
      await tx.meal.deleteMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } } });
      for (const m of meals)
        await tx.meal.create({ data: {
          userId, date: toDate(m.date), slot: m.slot, recipeId: m.recipeId, kcalTarget: Math.round(m.target.kcal), proteinTarget: Math.round(m.target.proteinG),
          kcal: m.portion.kcal, proteinG: m.portion.proteinG, pickedBy,
          ingredients: { create: m.portion.items.filter((i) => i.grams > 0).map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })) },
        } });
    });
  }

  private saveRecipe(tx: Prisma.TransactionClient, r: GeneratedRecipe) {
    const data = { templateId: r.templateId, name: r.name, subtitle: r.subtitle, choices: r.choices, tags: r.tags };
    return tx.generatedRecipe.upsert({ where: { id: r.id }, update: data, create: { id: r.id, ...data } });
  }

  /** Re-sizes the grams of every meal from `from` on, after the calorie target changed. No AI needed (§7b). */
  async resizeMeals(userId: string, from: string) {
    const mi = await this.menuInput(userId, mondayOf(from));
    const t = mealTargets(mi.day, mi.mealsPerDay);
    const slotTarget = { breakfast: t[0]!, lunch: t[t.length - 2] ?? t[0]!, dinner: t[t.length - 1]! };
    const meals = await this.db.meal.findMany({ where: { userId, date: { gte: toDate(from) } } });
    for (const m of meals) {
      const r = fromId(m.recipeId, mi.templates, mi.book);
      if (!r) continue;
      const p = portion(r, mi.book, slotTarget[m.slot]);
      await this.db.$transaction([
        this.db.mealIngredient.deleteMany({ where: { mealId: m.id } }),
        this.db.meal.update({ where: { id: m.id }, data: {
          kcalTarget: Math.round(slotTarget[m.slot].kcal), proteinTarget: Math.round(slotTarget[m.slot].proteinG), kcal: p.kcal, proteinG: p.proteinG,
          ingredients: { create: p.items.filter((i) => i.grams > 0).map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })) },
        } }),
      ]);
    }
    return meals.length;
  }

  /** HelloFresh-style swap on one meal: change its protein (or another slot). The grams are re-sized. */
  async swapDish(userId: string, date: string, slot: 'breakfast' | 'lunch' | 'dinner', key: string, ingredientId: string) {
    const meal = await this.db.meal.findUnique({ where: { userId_date_slot: { userId, date: toDate(date), slot } } });
    if (!meal) throw new NotFoundException(`No ${slot} planned on ${date}.`);
    const mi = await this.menuInput(userId, mondayOf(date));
    const r = fromId(meal.recipeId, mi.templates, mi.book);
    if (!r) throw new NotFoundException('This dish is no longer in the catalog.');
    const s = swap(r, key, ingredientId, mi.templates, mi.book, mi.prefs);
    if ('refused' in s) return { applied: false, reason: s.refused };
    const t = mealTargets(mi.day, mi.mealsPerDay);
    const target = slot === 'breakfast' ? t[0]! : slot === 'lunch' ? t[t.length - 2]! : t[t.length - 1]!;
    const p = portion(s.recipe, mi.book, target);
    await this.db.$transaction(async (tx) => {
      await this.saveRecipe(tx, s.recipe);
      await tx.mealIngredient.deleteMany({ where: { mealId: meal.id } });
      await tx.meal.update({ where: { id: meal.id }, data: { recipeId: s.recipe.id, kcal: p.kcal, proteinG: p.proteinG, pickedBy: 'user', ingredients: { create: p.items.filter((i) => i.grams > 0).map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })) } } });
    });
    return { applied: true, reason: `Now: ${s.recipe.name}, ${p.kcal} kcal, ${p.proteinG} g protein.`, recipeId: s.recipe.id };
  }

  async rateDish(userId: string, recipeId: string, stars: number) {
    if (!(await this.db.generatedRecipe.findUnique({ where: { id: recipeId } }))) throw new NotFoundException('Unknown dish.');
    await this.db.recipeRating.upsert({ where: { userId_recipeId: { userId, recipeId } }, update: { stars, ratedAt: new Date() }, create: { userId, recipeId, stars } });
    return { ok: true };
  }

  async getShoppingList(userId: string, weekStart: string): Promise<ShoppingList> {
    const monday = mondayOf(weekStart);
    const [p, { book }, meals] = await Promise.all([
      this.profile(userId), this.catalog(),
      this.db.meal.findMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } }, include: { ingredients: true } }),
    ]);
    const b = basket(meals.map((m) => ({ items: m.ingredients.map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })), kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, gap: { kcal: 0, proteinG: 0 } })), book);
    return { weekStart: monday, budgetEur: Number(p.weeklyBudgetEur), store: p.store, items: b.rows.map((r) => ({ name: r.name, grams: r.grams, packs: r.packs, packG: r.packG, estEur: r.eur })), totalEur: b.totalEur };
  }

  // ---------- training ----------

  /** The workout of the day: created from the program the first time it's asked for, with progression from last time. */
  private async workoutFor(userId: string, date: string, trainingDays: number[]): Promise<TodayPlan['workout']> {
    let w = await this.db.workout.findFirst({ where: { userId, date: toDate(date) }, include: { exercises: { include: { exercise: true }, orderBy: { order: 'asc' } } } });
    if (!w) {
      const k = trainingDays.indexOf(weekday(date));
      if (k < 0) return null;
      const tpl = await this.db.workoutTemplate.findUnique({ where: { id: GYM_ORDER[k % GYM_ORDER.length]! }, include: { exercises: { orderBy: { order: 'asc' } } } });
      if (!tpl) return null;
      const rows = [];
      for (const x of tpl.exercises) {
        const prescription = { exerciseId: x.exerciseId, body: 'upper' as 'upper' | 'lower', sets: x.sets ?? 3, repsMin: x.repsMin ?? 8, repsMax: x.repsMax ?? 12, loadKg: n(x.loadKg) ?? 0 };
        const last = await this.db.workoutExercise.findFirst({ where: { exerciseId: x.exerciseId, workout: { userId, date: { lt: toDate(date) } } }, orderBy: { workout: { date: 'desc' } }, include: { workout: { include: { sets: true } } } });
        let load = n(x.loadKg), repsMin = prescription.repsMin;
        if (last) {
          const ex = await this.db.exercise.findUnique({ where: { id: x.exerciseId } });
          const lower = /quad|hamstring|glute|calf|calves/i.test(ex?.muscle ?? '');
          const sets = last.workout.sets.filter((s) => s.exerciseId === x.exerciseId).map((s) => ({ reps: s.repsDone ?? 0, loadKg: n(s.loadDone) ?? 0, rir: s.rir, done: s.done }));
          const next = nextSession({ ...prescription, body: lower ? 'lower' : 'upper', loadKg: n(last.loadKg) ?? 0, repsMin: last.repsMin, repsMax: last.repsMax }, sets.length ? sets : null);
          load = n(last.loadKg) === null ? null : next.loadKg;
          repsMin = next.repsTarget;
        }
        rows.push({ order: x.order, exerciseId: x.exerciseId, sets: prescription.sets, repsMin, repsMax: Math.max(repsMin, prescription.repsMax), loadKg: load, restS: x.restS, rir: x.rir ?? RULES.topRir, workS: x.workS });
      }
      w = await this.db.workout.create({
        data: { userId, date: toDate(date), type: tpl.type, templateId: tpl.id, name: tpl.name, exercises: { create: rows } },
        include: { exercises: { include: { exercise: true }, orderBy: { order: 'asc' } } },
      });
    }
    return {
      id: w.id, type: w.type, name: w.name,
      exercises: w.exercises.map((e): PlannedExercise => ({ exerciseId: e.exerciseId, name: e.exercise.name, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, loadKg: n(e.loadKg), restS: e.restS, rir: e.rir })),
    };
  }

  // ---------- logs ----------

  async logSteps(userId: string, date: string, steps: number): Promise<void> {
    await this.profile(userId);
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { steps }, create: { userId, date: toDate(date), steps } });
  }

  async logWeight(userId: string, date: string, kg: number): Promise<void> {
    await this.profile(userId);
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { weightKg: kg }, create: { userId, date: toDate(date), weightKg: kg } });
  }

  async logFatigue(userId: string, date: string, signals: string[]) {
    await this.profile(userId);
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { fatigue: signals }, create: { userId, date: toDate(date), fatigue: signals } });
  }

  async addContextNote(userId: string, text: string, source: 'chat' | 'mcp'): Promise<void> {
    await this.profile(userId);
    await this.db.contextNote.create({ data: { userId, source, type: 'free_text', text } });
  }

  // ---------- the nightly decision ----------

  /** One decision a night (§3.4): reads the weight trend and the phase, changes calories or the phase, explains why. */
  async runDailyDecision(userId: string, date = today()) {
    const [p, t, phase, logs] = await Promise.all([
      this.profile(userId), this.target(userId),
      this.db.phase.findFirst({ where: { userId, endedAt: null }, orderBy: { startedAt: 'desc' } }),
      this.db.dailyLog.findMany({ where: { userId, date: { gte: toDate(addDays(date, -6)), lte: toDate(date) } } }),
    ]);
    if (!phase) throw new NotFoundException('No phase: finish onboarding first.');
    const weight = await this.latestWeight(userId);
    const floor = kcalFloor(bodyOf(p, weight, date));
    const fatigue = new Set(logs.flatMap((l) => l.fatigue)).size;
    const lastChange = t.validFrom > phase.startedAt ? t.validFrom : phase.startedAt;
    const trend = weightTrend(logs.filter((l) => l.weightKg !== null).map((l) => ({ date: iso(l.date), kg: Number(l.weightKg) })), date);
    const d = decide({
      phase: phase.phase as PhaseName, goal: p.goal as Goal, kcal: t.kcal, maintenanceKcal: phase.maintenanceKcal, floorKcal: floor,
      lastChangeAt: lastChange.toISOString(), lastKcalDelta: t.validFrom > phase.startedAt ? (t.kcalDelta as -200 | 0 | 200) : 0,
      phaseStartedAt: phase.startedAt.toISOString(), fatigueSignals: fatigue,
      compositionReached: phase.compositionReached, fatToleranceReached: phase.fatToleranceReached,
    }, trend, `${date}T23:00:00Z`);

    // A ±200 moves carbs only (protein and fat stay); entering lean bulk starts at maintenance + 5 %.
    const current = { kcal: t.kcal, proteinG: t.proteinG, fatG: t.fatG, carbsG: t.carbsG, fibreG: t.fibreG };
    const entry = d.phase !== phase.phase && d.maintenanceKcal !== null ? entryKcal(d.phase, d.maintenanceKcal, t.kcal) : t.kcal;
    const next = d.kcalDelta ? applyKcalChange(current, d.kcalDelta > 0 ? 1 : -1, floor).macros : entry !== t.kcal ? macrosFor(weight, entry, p.goal as Goal) : null;
    const kcal = next?.kcal ?? t.kcal;
    await this.db.$transaction(async (tx) => {
      if (d.phase !== phase.phase) {
        await tx.phase.update({ where: { id: phase.id }, data: { endedAt: new Date() } });
        await tx.phase.create({ data: { userId, phase: d.phase, maintenanceKcal: d.maintenanceKcal } });
      } else if (d.maintenanceKcal !== phase.maintenanceKcal) {
        await tx.phase.update({ where: { id: phase.id }, data: { maintenanceKcal: d.maintenanceKcal } });
      }
      if (next) await tx.nutritionTarget.create({ data: { userId, ...next, floorKcal: floor, kcalDelta: d.kcalDelta, reason: d.reason } });
      await tx.engineDecision.create({ data: { userId, kind: 'daily_decision', before: { phase: phase.phase, kcal: t.kcal }, after: { phase: d.phase, kcal }, applied: next !== null || d.phase !== phase.phase, reason: d.reason } });
    });
    if (kcal !== t.kcal) await this.resizeMeals(userId, addDays(date, 1));
    return { phase: d.phase, kcal, kcalDelta: kcal - t.kcal, reason: d.reason, trend };
  }

  async runAllDecisions(date = today()) {
    const users = await this.db.profile.findMany({ select: { userId: true } });
    let done = 0;
    for (const u of users) {
      try { await this.runDailyDecision(u.userId, date); done++; } catch { /* no weigh-in yet: nothing to decide */ }
    }
    return done;
  }

  // ---------- review and proposed changes ----------

  async getWeekReview(userId: string, weekStart: string): Promise<WeekReview> {
    const monday = mondayOf(weekStart), sunday = addDays(monday, 6);
    const range = { gte: toDate(monday), lte: toDate(sunday) };
    const [phase, workouts, meals, notes, logs, list] = await Promise.all([
      this.db.phase.findFirst({ where: { userId, endedAt: null }, orderBy: { startedAt: 'desc' } }),
      this.db.workout.findMany({ where: { userId, date: range } }),
      this.db.meal.findMany({ where: { userId, date: range }, include: { recipe: true } }),
      this.db.contextNote.findMany({ where: { userId, createdAt: { gte: toDate(monday), lt: toDate(addDays(sunday, 1)) } } }),
      this.db.dailyLog.findMany({ where: { userId, date: range } }),
      this.getShoppingList(userId, monday),
    ]);
    const trend = weightTrend(logs.filter((l) => l.weightKg !== null).map((l) => ({ date: iso(l.date), kg: Number(l.weightKg) })), sunday);
    const p = await this.profile(userId);
    // On pace = the weight does what the current phase wants: down in fat loss, up or flat in lean bulk, flat otherwise.
    const want = phase?.phase === 'deficit_down' || phase?.phase === 'deficit_up' || phase?.phase === 'reset' ? 'down' : phase?.phase === 'lean_bulk' ? 'up' : 'flat';
    return {
      weekStart: monday,
      workouts: { planned: workouts.length, done: workouts.filter((w) => w.status === 'done').length, missed: workouts.filter((w) => w.status === 'missed').map((w) => ({ date: iso(w.date), name: w.name, reason: w.note })) },
      meals: { skipped: meals.filter((m) => m.eaten === false).map((m) => ({ date: iso(m.date), slot: m.slot, reason: m.note })), notes: notes.filter((x) => x.type === 'meal_feedback').map((x) => x.text) },
      pain: notes.filter((x) => x.type === 'injury').map((x) => ({ date: iso(x.createdAt), area: String((x.payload as { area?: string } | null)?.area ?? x.text), exercise: (x.payload as { exercise?: string } | null)?.exercise ?? null })),
      weight: { trendKgPerWeek: trend?.slopeKgPerWeek ?? 0, onPace: trend ? trend.direction === want || (want === 'up' && trend.direction === 'flat') : false },
      steps: { weeklyTarget: p.stepCap * 7, done: logs.reduce((s, l) => s + (l.steps ?? 0), 0) },
      groceries: { spentEur: list.totalEur, budgetEur: Number(p.weeklyBudgetEur) },
    };
  }

  /** "Claude proposes, the engine decides": each change is checked, applied or refused with a reason, and recorded. */
  async proposeChanges(userId: string, changes: ProposedChange[]): Promise<ChangeResult[]> {
    const [p, t, exercises, injuries] = await Promise.all([
      this.profile(userId), this.target(userId), this.db.exercise.findMany(),
      this.db.contextNote.findMany({ where: { userId, active: true, type: 'injury' } }),
    ]);
    const weight = await this.latestWeight(userId);
    const ctx = {
      floorKcal: kcalFloor(bodyOf(p, weight, today())),
      injuredAreas: injuries.map((x) => String((x.payload as { area?: string } | null)?.area ?? '')).filter(Boolean),
      exerciseAreas: Object.fromEntries(exercises.map((e) => [e.id, e.areas])),
      repRange: RULES.repRange,
    };
    const results: ChangeResult[] = [];
    for (const change of changes) {
      const r = validateChange(change, ctx);
      if (r.applied) {
        if (change.kind === 'kcal_target') {
          const m = macrosFor(weight, change.kcal, p.goal as Goal);
          await this.db.nutritionTarget.create({ data: { userId, ...m, floorKcal: ctx.floorKcal, kcalDelta: 0, reason: change.reason } });
          await this.resizeMeals(userId, today());
        } else if (change.kind === 'swap_exercise') {
          const w = await this.db.workout.findFirst({ where: { userId, date: toDate(change.date) }, include: { exercises: true } });
          const row = w?.exercises.find((e) => e.exerciseId === change.from);
          if (!w || !row) { results.push({ change, applied: false, reason: `${change.from} isn't in your workout on ${change.date}.` }); continue; }
          await this.db.workoutExercise.update({ where: { workoutId_order: { workoutId: w.id, order: row.order } }, data: { exerciseId: change.to } });
        } else if (change.kind === 'set_reps') {
          await this.db.workoutExercise.updateMany({
            where: { exerciseId: change.exerciseId, workout: { userId, status: 'planned', date: { gte: toDate(today()) } } },
            data: { sets: change.sets, repsMin: change.repsMin, repsMax: change.repsMax, ...(change.loadKg !== null ? { loadKg: change.loadKg } : {}) },
          });
        }
      }
      await this.db.engineDecision.create({ data: { userId, kind: 'proposed_change', after: change as object, applied: r.applied, reason: r.reason } });
      results.push(r);
    }
    return results;
  }
}
