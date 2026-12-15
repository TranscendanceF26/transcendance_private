// Owned by plan. The real EnginePort: reads the user's data with Prisma, asks packages/engine, stores the result.
// Every number comes from the engine; this file only loads, maps and saves.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CartLine, ChangeResult, EnginePort, MealBrief, MealDetail, MealsWeek, MenuDish, OnboardingInput, OnboardingResult, PickWeekInput, PlanSettings, PlannedExercise, PlannedMeal, ProposedChange, RecipeFilter,
  RecipeSummary, ShoppingList, TodayPlan, WeekMealPlanInput, WeekMealPlanResult, WeekReview } from '@stepzero/contracts';
import {
  RULES, adaptSession, allowed, applyKcalChange, basket, householdPortions, decide, entryKcal, fromId, kcalFloor, macrosFor, mealTargets, nextInterval, nextSession, plannedJourney, planWeek, portion,
  loggedDayKcal, rankDishes, recipeTags, stepsPerRemainingDay, swap, validateChange, weekMenu, weeklyBalance, weightTrend,
  type FoodPrefs, type GeneratedRecipe, type Goal, type Ingredient, type IngredientBook, type MealTarget, type MenuInput, type Phase as PhaseName,
  type Portion, type Recipe, type RecipeTag, type RecipeTemplate, type Role } from '@stepzero/engine';
import { PrismaService } from '../platform/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { addDays, iso, mondayOf, toDate, today, weekDays, weekday } from './dates';
import { bodyOf, onboardingRecords } from './onboarding';
import { ShopProducts, toIngredient, type Problem } from './shop-products';
import { Activity } from './activity';
import { buildProgress } from './progress';

const SLOTS = { 1: ['dinner'], 2: ['lunch', 'dinner'], 3: ['breakfast', 'lunch', 'dinner'] } as const;
type Slot = 'breakfast' | 'lunch' | 'dinner';
type Week = { dinners: string[]; lunches: string[]; breakfasts: string[] };
/** A dish as stored: a generated one (source template) or one written by the user's Claude. */
type StoredRecipe = Recipe & { source: 'template' | 'claude'; templateId?: string; choices?: Record<string, string>; subtitle: string; steps: string[]; utensils: string[]; tags: RecipeTag[] };
const ROLE = { protein: 'p', carb: 'c', fixed: 'v' } as const;
/** Same text, same id: a recipe Claude sends twice is stored once. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
const slotTargets = (day: MealTarget, mealsPerDay: 1 | 2 | 3): Record<Slot, MealTarget> => {
  const t = mealTargets(day, mealsPerDay);
  return { breakfast: t[0]!, lunch: t[t.length - 2] ?? t[0]!, dinner: t[t.length - 1]! };
};
export const GYM_ORDER = ['gym-u1', 'gym-l1', 'gym-u2', 'gym-l2', 'gym-fb'];
/** The home (no-excuse) version of each gym day. A rest day's optional session is the full-body one. */
export const HOME_OF: Record<string, string> = { 'gym-u1': 'home-u', 'gym-u2': 'home-u', 'gym-l1': 'home-l', 'gym-l2': 'home-l', 'gym-fb': 'home-f' };
export type WorkoutType = 'gym' | 'no_excuse';
/** What the profile says about a training day. */
export type DayProgram = { trainingDays: number[]; place: string; pain: string[]; priorities: string[]; sessionMin: number };
/** The day's program type: no-excuse for a user training at home, gym otherwise; null on a rest day. */
export const defaultType = (p: DayProgram, date: string): WorkoutType | null =>
  p.trainingDays.includes(weekday(date)) ? (p.place === 'home' ? 'no_excuse' : 'gym') : null;
/** The template a day follows: the k-th training day of the week takes the k-th gym day of the rotation (or its home version). */
export function templateFor(p: DayProgram, date: string, type: WorkoutType): string | null {
  const k = [...p.trainingDays].sort((a, b) => a - b).indexOf(weekday(date));
  if (k < 0) return type === 'no_excuse' ? 'home-f' : null;
  const gym = GYM_ORDER[k % GYM_ORDER.length]!;
  return type === 'gym' ? gym : HOME_OF[gym]!;
}
export const WORKOUT_INCLUDE = {
  exercises: { include: { exercise: { include: { videos: true } } }, orderBy: { order: 'asc' } },
  sets: { orderBy: { setNo: 'asc' } },
} as const satisfies Prisma.WorkoutInclude;
type ExerciseRow = { name: string; muscle: string | null; compound: boolean; cue: string | null; videos: { url: string }[] };
const exerciseView = (e: ExerciseRow) => ({ name: e.name, muscle: e.muscle, compound: e.compound, cue: e.cue, videoUrl: e.videos[0]?.url ?? null });
/** A workout as the API reads it: saved, or a future day's preview (id null). */
export interface WorkoutDraft {
  id: string | null; date: string; type: WorkoutType; name: string; status: 'planned' | 'done' | 'missed'; note: string | null; rounds: number | null; feltEasy: boolean | null;
  exercises: { exerciseId: string; order: number; sets: number; repsMin: number; repsMax: number; loadKg: number | null; restS: number; rir: number; workS: number | null; exercise: ReturnType<typeof exerciseView> }[];
  sets: { exerciseId: string; setNo: number; repsDone: number | null; loadKg: number | null; rir: number | null }[];
}
export function toDraft(w: Prisma.WorkoutGetPayload<{ include: typeof WORKOUT_INCLUDE }>): WorkoutDraft {
  return {
    id: w.id, date: iso(w.date), type: w.type, name: w.name, status: w.status, note: w.note, rounds: w.rounds, feltEasy: w.feltEasy,
    exercises: w.exercises.map((e) => ({ exerciseId: e.exerciseId, order: e.order, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, loadKg: n(e.loadKg), restS: e.restS, rir: e.rir, workS: e.workS, exercise: exerciseView(e.exercise) })),
    sets: w.sets.map((s) => ({ exerciseId: s.exerciseId, setNo: s.setNo, repsDone: s.repsDone, loadKg: n(s.loadDone), rir: s.rir })),
  };
}
/** Lower-body exercises progress by +5 kg, the rest by +2.5 kg. */
export const isLower = (muscle: string | null) => /quad|hamstring|glute|calf|calves/i.test(muscle ?? '');
const n = (x: unknown) => (x === null || x === undefined ? null : Number(x));

@Injectable()
export class PlanEngine implements EnginePort {
  constructor(private readonly db: PrismaService, private readonly shop: ShopProducts, private readonly activity: Activity) {}

  // ---------- loading ----------

  /** The fallback catalog (products the templates use) and active templates, as engine inputs. */
  async catalog(): Promise<{ book: IngredientBook; templates: RecipeTemplate[] }> {
    const [ings, tpls] = await Promise.all([this.db.ingredient.findMany({ where: { source: 'catalog' } }), this.db.recipeTemplate.findMany({ where: { active: true } })]);
    const book: IngredientBook = Object.fromEntries(ings.map((i) => [i.id, toIngredient(i)]));
    const templates = tpls.map((t) => ({
      id: t.id, meal: t.meal as 'main' | 'breakfast', name: t.name, subtitle: t.subtitle, minutes: t.minutes, difficulty: t.difficulty as 'Easy' | 'Medium',
      slots: t.slots as never, fixed: t.fixed as { ingredientId: string; grams: number; role: Role }[], steps: t.steps as string[], utensils: t.utensils,
    }));
    return { book, templates };
  }

  findProfile(userId: string) {
    return this.db.profile.findUnique({ where: { userId } });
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
      people: householdPortions(p.adults, p.kids), batchCook: p.batchCook,
    };
  }

  private async latestWeight(userId: string): Promise<number> {
    const w = await this.db.dailyLog.findFirst({ where: { userId, weightKg: { not: null } }, orderBy: { date: 'desc' } });
    if (!w?.weightKg) throw new NotFoundException('No weigh-in yet.');
    return Number(w.weightKg);
  }

  // ---------- onboarding ----------

  async onboard(userId: string, a: OnboardingInput): Promise<Omit<OnboardingResult, 'trainingWeek'>> {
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
      if (r.notes.length) await tx.contextNote.createMany({ data: r.notes });
    });
    // The week is planned right away, like a meal kit: the results page shows the real dinners, sized for the targets.
    const monday = mondayOf(today());
    await this.generateWeek(userId, monday);
    const [dinners, basket] = await Promise.all([
      this.db.meal.findMany({ where: { userId, slot: 'dinner', date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } }, include: { recipe: { select: { name: true } } }, orderBy: { date: 'asc' } }),
      this.getShoppingList(userId, monday),
    ]);
    const t = r.target;
    return {
      showNumbers: true,
      targets: { kcal: t.kcal, proteinG: t.proteinG, fatG: t.fatG, carbsG: t.carbsG, fibreG: t.fibreG },
      stepCap: r.profile.stepCap,
      journey: plannedJourney(a.goal),
      reason: t.reason,
      dinners: dinners.map((m) => ({ date: iso(m.date), name: m.recipe.name, recipeId: m.recipeId })),
      basketEur: basket.totalEur,
      budgetEur: basket.budgetEur,
    };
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
      workout: await this.workoutFor(userId, date, p).then((w) => w && {
        id: w.id, type: w.type, name: w.name,
        exercises: w.exercises.map((e): PlannedExercise => ({ exerciseId: e.exerciseId, name: e.exercise.name, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, loadKg: e.loadKg, restS: e.restS, rir: e.rir })),
      }),
      meals: await this.mealsOn(userId, date),
    };
  }

  private async mealsOn(userId: string, date: string): Promise<PlannedMeal[]> {
    const meals = await this.db.meal.findMany({ where: { userId, date: toDate(date) }, include: { recipe: true, ingredients: { include: { ingredient: true } } } });
    const order = { breakfast: 0, lunch: 1, dinner: 2 };
    return meals.sort((a, b) => order[a.slot] - order[b.slot]).map((m) => ({
      slot: m.slot, recipeId: m.recipeId, name: m.recipe.name, steps: m.recipe.steps as string[], kcal: m.kcal, proteinG: m.proteinG,
      ingredients: m.ingredients.map((i) => ({ ingredientId: i.ingredientId, name: i.ingredient.name, grams: i.grams })),
    }));
  }

  // ---------- meals: with Claude ----------

  /** What the user's Claude needs to write their week of meals. The numbers are the engine's. */
  async getMealBrief(userId: string, weekStart: string): Promise<MealBrief> {
    const monday = mondayOf(weekStart);
    const [p, t, recent, ratings, notes] = await Promise.all([
      this.profile(userId), this.target(userId),
      this.db.meal.findMany({ where: { userId, date: { gte: toDate(addDays(monday, -14)), lt: toDate(monday) } }, include: { recipe: { select: { name: true } } }, distinct: ['recipeId'] }),
      this.db.recipeRating.findMany({ where: { userId }, include: { recipe: { select: { name: true } } }, orderBy: { ratedAt: 'desc' }, take: 30 }),
      this.db.contextNote.findMany({ where: { userId, active: true, type: { in: ['meal_feedback', 'free_text'] } }, orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    const mpd = p.mealsPerDay as 1 | 2 | 3, st = slotTargets({ kcal: t.kcal, proteinG: t.proteinG }, mpd);
    return {
      weekStart: monday,
      showNumbers: !p.noNumbers,
      daily: { kcal: t.kcal, proteinG: t.proteinG, fatG: t.fatG, carbsG: t.carbsG, fibreG: t.fibreG },
      meals: SLOTS[mpd].map((slot) => ({ slot, kcal: Math.round(st[slot].kcal), proteinG: Math.round(st[slot].proteinG) })),
      diet: p.diet, allergens: p.allergens, dislikes: p.dislikes, maxMinutes: p.maxMinutes, budgetEur: Number(p.weeklyBudgetEur), store: p.store,
      recentDishes: recent.map((m) => m.recipe.name),
      ratings: ratings.map((r) => ({ name: r.recipe.name, stars: r.stars })),
      feedback: notes.map((n) => n.text),
      howTo: [
        `Write ${mpd === 1 ? 'dinners' : 'recipes'} for 7 days (${SLOTS[mpd].join(', ')}), each under ${p.maxMinutes} minutes, for one portion. ${p.batchCook ? "Batch cooking is welcome: the same recipe can be yesterday's dinner and today's lunch." : 'The user wants a fresh recipe at every meal: no leftovers from yesterday.'}`,
        ...(p.adults + p.kids > 1 ? [`The user cooks for ${p.adults} adult${p.adults > 1 ? 's' : ''}${p.kids ? ` and ${p.kids} child${p.kids > 1 ? 'ren' : ''}` : ''}: write one portion, the engine buys ${householdPortions(p.adults, p.kids)} portions of everything (and checks the budget on that).`] : []),
        'Find every ingredient with the Carrefour search_products tool (one search per ingredient, no linking words). Send its gtin as ean, its label as name, its packaging text and its price as priceEur.',
        "Carrefour shows no nutrition: the engine reads it from Open Food Facts by EAN. If a product comes back with \"not on Open Food Facts\", send its nutrition per 100 g as shown on the product page, or pick another product.",
        "Give every product's animal (null for plant-based) and allergens. Mark in each recipe the main protein source(s) as protein, the starch as carb, everything else as fixed.",
        `The engine re-sizes the protein and carb grams so each meal hits its calories (${SLOTS[mpd].map((s) => `${s} ${Math.round(st[s].kcal)} kcal`).join(', ')}), and refuses a plan over the €${Number(p.weeklyBudgetEur)} budget.`,
        'Then add the returned cart to Carrefour with add_to_cart (EAN × packs), after the user agrees.',
      ],
    };
  }

  /**
   * Claude's week: checks the products (nutrition from Open Food Facts, diet, allergies), sizes every meal to its
   * calories, checks the budget, saves the week and returns the cart to add in Carrefour. "Claude proposes, the engine decides."
   */
  async setWeekMealPlan(userId: string, input: WeekMealPlanInput): Promise<WeekMealPlanResult> {
    const monday = mondayOf(input.weekStart);
    const [p, t] = await Promise.all([this.profile(userId), this.target(userId)]);
    const mpd = p.mealsPerDay as 1 | 2 | 3, day = { kcal: t.kcal, proteinG: t.proteinG }, budget = Number(p.weeklyBudgetEur);
    const out = (x: Partial<WeekMealPlanResult>): WeekMealPlanResult => ({ saved: false, dailyKcal: t.kcal, dailyProteinG: t.proteinG, basketEur: 0, problems: [], cart: [], meals: [], ...x });
    const problems: Problem[] = [];

    // 1. Shape: every recipe item is a product sent, every meal the user eats has a recipe.
    const sent = new Set(input.products.map((x) => x.ean)), keys = new Set(input.recipes.map((r) => r.key));
    for (const r of input.recipes) {
      for (const i of r.items) if (!sent.has(i.ean)) problems.push({ recipe: r.key, reason: `${r.name} uses EAN ${i.ean}, which isn't in products.` });
      if (!r.items.some((i) => i.role !== 'fixed')) problems.push({ recipe: r.key, reason: `${r.name} has no protein or carb item, so the engine can't size it: mark the main ingredients.` });
      if (r.minutes > p.maxMinutes) problems.push({ recipe: r.key, reason: `${r.name} takes ${r.minutes} minutes; the user has ${p.maxMinutes}.` });
    }
    input.days.forEach((d, n) => {
      for (const slot of SLOTS[mpd]) {
        const key = d[slot];
        if (!key) problems.push({ reason: `${weekDays(monday)[n]} has no ${slot}: the user eats ${SLOTS[mpd].join(', ')}.` });
        else if (!keys.has(key)) problems.push({ reason: `${weekDays(monday)[n]} ${slot}: no recipe with key "${key}".` });
      }
    });

    // 2. Products: nutrition, diet, allergies, dislikes.
    const kinds: Record<string, Ingredient['kind']> = {};
    for (const r of input.recipes) for (const i of r.items) kinds[i.ean] ??= i.role === 'protein' ? 'protein' : i.role === 'carb' ? 'carb' : 'veg';
    const prefs: FoodPrefs = { diet: p.diet, allergens: p.allergens, dislikes: p.dislikes, maxMinutes: p.maxMinutes };
    const resolved = await this.shop.resolve(input.products, prefs, kinds);
    problems.push(...resolved.problems);
    if (problems.length) return out({ refused: `${problems.length} problem${problems.length > 1 ? 's' : ''} to fix, then send the plan again.`, problems });

    // 3. Recipes as the engine sees them, then every meal sized for this user.
    const book: IngredientBook = Object.fromEntries(Object.values(resolved.byEan).map((i) => [i.id, i]));
    const recipes: Record<string, StoredRecipe> = {}, idOf: Record<string, string> = {};
    for (const r of input.recipes) {
      const items = r.items.map((i) => ({ ingredientId: resolved.byEan[i.ean]!.id, grams: Math.round(i.grams), role: ROLE[i.role] as Role }));
      const id = `c:${hash(JSON.stringify([r.name, r.steps, items]))}`;
      idOf[r.key] = id;
      recipes[id] = { id, source: 'claude', name: r.name, subtitle: r.subtitle ?? '', minutes: r.minutes, steps: r.steps, utensils: [], items, tags: recipeTags(items, book, r.minutes) };
    }
    const pick = (slot: Slot) => input.days.map((d) => (mpd === 1 && slot !== 'dinner') || (mpd === 2 && slot === 'breakfast') ? '' : idOf[d[slot]!] ?? '');
    const week: Week = { dinners: pick('dinner'), lunches: pick('lunch'), breakfasts: pick('breakfast') };
    const meals = this.sizeWeek(monday, day, mpd, week, recipes, book);
    const b = basket(meals.map((m) => m.portion), book, householdPortions(p.adults, p.kids)); // the cart feeds the whole household
    const cart: CartLine[] = b.rows.map((r) => ({ ean: book[r.ingredientId]!.ean!, name: r.name, packs: r.packs, eur: r.eur }));
    const shown = meals.map((m) => ({
      date: m.date, slot: m.slot, recipe: recipes[m.recipeId]!.name, kcal: m.portion.kcal, proteinG: m.portion.proteinG,
      items: m.portion.items.filter((i) => i.grams > 0).map((i) => ({ name: book[i.ingredientId]!.name, grams: i.grams })),
    }));
    if (b.totalEur > budget)
      return out({ basketEur: b.totalEur, cart, meals: shown, refused: `€${b.totalEur.toFixed(2)} of groceries: over the €${budget} budget. Use cheaper products or fewer different ones.` });

    await this.saveWeek(userId, monday, meals, recipes, 'claude');
    await this.db.engineDecision.create({ data: { userId, kind: 'week_plan', after: { weekStart: monday, by: 'claude', dinners: week.dinners.map((id) => recipes[id]?.name ?? null) }, reason: `Week planned by Claude: €${b.totalEur.toFixed(2)} of groceries.` } });
    return out({ saved: true, basketEur: b.totalEur, cart, meals: shown });
  }

  // ---------- meals: without Claude (the generator) ----------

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

  private stored(r: GeneratedRecipe): StoredRecipe {
    return { ...r, source: 'template' };
  }

  /** The engine picks the week (dinners, lunch = yesterday's dinner, breakfasts) and saves it with grams. */
  async generateWeek(userId: string, weekStart: string) {
    const monday = mondayOf(weekStart);
    const input = await this.menuInput(userId, monday);
    const prev = await this.db.meal.findFirst({ where: { userId, date: toDate(addDays(monday, -1)), slot: 'dinner' } });
    const plan = planWeek({ ...input, previousDinner: prev?.recipeId ?? null });
    const recipes = Object.fromEntries(Object.entries(plan.recipes).map(([id, r]) => [id, this.stored(r)]));
    await this.saveWeek(userId, monday, this.sizeWeek(monday, input.day, input.mealsPerDay, plan, recipes, input.book), recipes, 'engine');
    await this.db.engineDecision.create({ data: { userId, kind: 'week_plan', after: { weekStart: monday, dinners: plan.dinners }, reason: plan.reason } });
    return { weekStart: monday, dinners: plan.dinners.map((id) => plan.recipes[id]!.name), basketEur: plan.basketEur, underBudget: plan.underBudget, reason: plan.reason };
  }

  /** Dinners the user picked from the menu in the app; the engine checks each dish fits, fills lunches and breakfasts, sizes it. */
  async pickWeek(userId: string, input: PickWeekInput) {
    const monday = mondayOf(input.weekStart);
    const mi = await this.menuInput(userId, monday);
    const refuse = (refused: string, basketEur = 0) => ({ saved: false, basketEur, refused });
    const recipes: Record<string, StoredRecipe> = {};
    for (const id of input.dinners) {
      const r = fromId(id, mi.templates, mi.book);
      if (!r) return refuse(`${id} isn't a dish from the menu.`);
      const bad = r.items.find((x) => !allowed(mi.book[x.ingredientId]!, mi.prefs));
      if (bad) return refuse(`${r.name} has ${mi.book[bad.ingredientId]!.name}, which doesn't fit your diet, allergies or dislikes.`);
      recipes[id] = this.stored(r);
    }
    const prev = await this.db.meal.findFirst({ where: { userId, date: toDate(addDays(monday, -1)), slot: 'dinner' } });
    const prevRecipe = prev ? fromId(prev.recipeId, mi.templates, mi.book) : null;
    if (prevRecipe) recipes[prevRecipe.id] = this.stored(prevRecipe);
    const lunches = mi.mealsPerDay < 2 ? [] : input.lunchRule === 'same_as_dinner' ? input.dinners : [prevRecipe?.id ?? input.dinners[0]!, ...input.dinners.slice(0, 6)];
    const breakfasts = mi.mealsPerDay === 3 ? planWeek(mi).breakfasts : [];
    for (const b of breakfasts) recipes[b] ??= this.stored(fromId(b, mi.templates, mi.book)!);
    const meals = this.sizeWeek(monday, mi.day, mi.mealsPerDay, { dinners: input.dinners, lunches, breakfasts }, recipes, mi.book);
    const eur = basket(meals.map((m) => m.portion), mi.book, mi.people).totalEur;
    if (eur > mi.budgetEur) return refuse(`€${eur.toFixed(2)} of groceries: over your €${mi.budgetEur} budget. Swap a dish for a cheaper one.`, eur);
    await this.saveWeek(userId, monday, meals, recipes, 'user');
    await this.db.engineDecision.create({ data: { userId, kind: 'week_plan', after: { weekStart: monday, dinners: input.dinners, by: 'user' }, reason: `Week picked: €${eur.toFixed(2)} of groceries.` } });
    return { saved: true, basketEur: eur };
  }

  /** Sizes every meal of a week for the user's targets: what saveWeek stores and what the basket counts. */
  private sizeWeek(monday: string, day: MealTarget, mealsPerDay: 1 | 2 | 3, week: Week, recipes: Record<string, Recipe>, book: IngredientBook) {
    const st = slotTargets(day, mealsPerDay);
    const out: { date: string; slot: Slot; recipeId: string; target: MealTarget; portion: Portion }[] = [];
    for (const [d, date] of weekDays(monday).entries())
      for (const slot of SLOTS[mealsPerDay]) {
        const id = slot === 'dinner' ? week.dinners[d] : slot === 'lunch' ? week.lunches[d] : week.breakfasts[d];
        if (id) out.push({ date, slot, recipeId: id, target: st[slot], portion: portion(recipes[id]!, book, st[slot]) });
      }
    return out;
  }

  private async saveWeek(userId: string, monday: string, meals: ReturnType<PlanEngine['sizeWeek']>, recipes: Record<string, StoredRecipe>, pickedBy: string) {
    await this.db.$transaction(async (tx) => {
      for (const id of new Set(meals.map((m) => m.recipeId))) await this.saveRecipe(tx, recipes[id]!);
      await tx.meal.deleteMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } } });
      for (const m of meals)
        await tx.meal.create({ data: {
          userId, date: toDate(m.date), slot: m.slot, recipeId: m.recipeId, kcalTarget: Math.round(m.target.kcal), proteinTarget: Math.round(m.target.proteinG),
          kcal: m.portion.kcal, proteinG: m.portion.proteinG, pickedBy,
          ingredients: { create: m.portion.items.filter((i) => i.grams > 0).map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })) },
        } });
    });
    // The week the engine fills on its own (opening the app) isn't news; a week the user or their Claude planned is.
    if (pickedBy !== 'engine') this.activity.emit(userId, 'week_plan_ready', "planned the week's meals");
  }

  /** Stores a dish and its items (one portion as written): resizing later reads them back. */
  // Same id = same content, so a dish two users save at the same moment is written once (insert, or skip if it exists).
  private async saveRecipe(tx: Prisma.TransactionClient, r: StoredRecipe) {
    await tx.recipe.createMany({ skipDuplicates: true, data: [{
      id: r.id, source: r.source, templateId: r.templateId ?? null, choices: r.choices ?? undefined, name: r.name, subtitle: r.subtitle,
      minutes: r.minutes, steps: r.steps, utensils: r.utensils, tags: r.tags,
    }] });
    await tx.recipeItem.createMany({ skipDuplicates: true, data: r.items.map((i) => ({ recipeId: r.id, ingredientId: i.ingredientId, grams: i.grams, role: i.role })) });
  }

  /** Re-sizes the grams of every meal from `from` on, after the calorie target changed. No AI needed (§7b): it reads the stored recipes. */
  async resizeMeals(userId: string, from: string, opts: { to?: string; kcal?: number } = {}) {
    const [p, t] = await Promise.all([this.profile(userId), this.target(userId)]);
    const st = slotTargets({ kcal: opts.kcal ?? t.kcal, proteinG: t.proteinG }, p.mealsPerDay as 1 | 2 | 3);
    const meals = await this.db.meal.findMany({ where: { userId, date: { gte: toDate(from), ...(opts.to ? { lte: toDate(opts.to) } : {}) } }, include: { recipe: { include: { items: { include: { ingredient: true } } } } } });
    for (const m of meals) {
      const items = m.recipe.items;
      const book: IngredientBook = Object.fromEntries(items.map((i) => [i.ingredientId, toIngredient(i.ingredient)]));
      const pr = portion({ id: m.recipeId, name: m.recipe.name, minutes: m.recipe.minutes, items: items.map((i) => ({ ingredientId: i.ingredientId, grams: i.grams, role: i.role as Role })) }, book, st[m.slot]);
      await this.db.$transaction([
        this.db.mealIngredient.deleteMany({ where: { mealId: m.id } }),
        this.db.meal.update({ where: { id: m.id }, data: {
          kcalTarget: Math.round(st[m.slot].kcal), proteinTarget: Math.round(st[m.slot].proteinG), kcal: pr.kcal, proteinG: pr.proteinG,
          ingredients: { create: pr.items.filter((i) => i.grams > 0).map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })) },
        } }),
      ]);
    }
    return meals.length;
  }

  /** HelloFresh-style swap on one meal: change its protein (or another slot). The grams are re-sized. Generated dishes only. */
  async swapDish(userId: string, date: string, slot: Slot, key: string, ingredientId: string) {
    const meal = await this.db.meal.findUnique({ where: { userId_date_slot: { userId, date: toDate(date), slot } }, include: { recipe: { select: { source: true } } } });
    if (!meal) throw new NotFoundException(`No ${slot} planned on ${date}.`);
    if (meal.recipe.source === 'claude') return { applied: false, reason: 'Claude wrote this recipe: ask Claude to change it.' };
    const mi = await this.menuInput(userId, mondayOf(date));
    const r = fromId(meal.recipeId, mi.templates, mi.book);
    if (!r) throw new NotFoundException('This dish is no longer in the catalog.');
    const s = swap(r, key, ingredientId, mi.templates, mi.book, mi.prefs);
    if ('refused' in s) return { applied: false, reason: s.refused };
    const p = portion(s.recipe, mi.book, slotTargets(mi.day, mi.mealsPerDay)[slot]);
    await this.db.$transaction(async (tx) => {
      await this.saveRecipe(tx, this.stored(s.recipe));
      await tx.mealIngredient.deleteMany({ where: { mealId: meal.id } });
      await tx.meal.update({ where: { id: meal.id }, data: { recipeId: s.recipe.id, kcal: p.kcal, proteinG: p.proteinG, pickedBy: 'user', ingredients: { create: p.items.filter((i) => i.grams > 0).map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })) } } });
    });
    return { applied: true, reason: `Now: ${s.recipe.name}, ${p.kcal} kcal, ${p.proteinG} g protein.`, recipeId: s.recipe.id };
  }

  async rateDish(userId: string, recipeId: string, stars: number) {
    if (!(await this.db.recipe.findUnique({ where: { id: recipeId } }))) throw new NotFoundException('Unknown dish.');
    await this.db.recipeRating.upsert({ where: { userId_recipeId: { userId, recipeId } }, update: { stars, ratedAt: new Date() }, create: { userId, recipeId, stars } });
    return { ok: true };
  }

  /** The week's groceries for the household: real products with their EAN, packs to buy and price. */
  async getShoppingList(userId: string, weekStart: string): Promise<ShoppingList> {
    const monday = mondayOf(weekStart);
    const p = await this.profile(userId);
    const { b, book, people } = await this.weekBasket(userId, monday, p);
    return {
      weekStart: monday, budgetEur: Number(p.weeklyBudgetEur), store: p.store, totalEur: b.totalEur, people,
      items: b.rows.map((r) => ({ ean: book[r.ingredientId]!.ean ?? null, name: r.name, packaging: book[r.ingredientId]!.packaging ?? null, grams: r.grams, packs: r.packs, packG: r.packG, estEur: r.eur })),
    };
  }

  private async weekBasket(userId: string, monday: string, p: { adults: number; kids: number }) {
    const meals = await this.db.meal.findMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } }, include: { ingredients: { include: { ingredient: true } } } });
    const book: IngredientBook = Object.fromEntries(meals.flatMap((m) => m.ingredients.map((i) => [i.ingredientId, toIngredient(i.ingredient)])));
    const people = householdPortions(p.adults, p.kids);
    const b = basket(meals.map((m) => ({ items: m.ingredients.map((i) => ({ ingredientId: i.ingredientId, grams: i.grams })), kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, gap: { kcal: 0, proteinG: 0 } })), book, people);
    return { b, book, people, meals };
  }

  // ---------- My meals ----------

  /** A week of meals for My meals. This week is filled on first open (like a meal kit); another week stays empty until planned. */
  async getMealsWeek(userId: string, weekStart: string): Promise<MealsWeek> {
    const monday = mondayOf(weekStart);
    const [p, t] = await Promise.all([this.profile(userId), this.target(userId)]);
    const load = () => this.db.meal.findMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } }, include: { recipe: true } });
    let meals = await load();
    if (!meals.length && monday === mondayOf(today())) { await this.generateWeek(userId, monday); meals = await load(); }
    const order = { breakfast: 0, lunch: 1, dinner: 2 };
    const { b } = meals.length ? await this.weekBasket(userId, monday, p) : { b: null };
    return {
      weekStart: monday, planned: meals.length > 0, showNumbers: !p.noNumbers, batchCook: p.batchCook,
      by: !meals.length ? null : meals.some((m) => m.pickedBy === 'claude') ? 'claude' : meals.every((m) => m.pickedBy === 'engine') ? 'engine' : 'user',
      daily: { kcal: t.kcal, proteinG: t.proteinG },
      days: weekDays(monday).map((date) => ({
        date,
        meals: meals.filter((m) => iso(m.date) === date).sort((x, y) => order[x.slot] - order[y.slot]).map((m) => ({
          slot: m.slot, recipeId: m.recipeId, name: m.recipe.name, subtitle: m.recipe.subtitle, minutes: m.recipe.minutes, kcal: m.kcal, proteinG: m.proteinG, eaten: m.eaten,
        })),
      })),
      basket: b && {
        totalEur: b.totalEur, budgetEur: Number(p.weeklyBudgetEur), people: householdPortions(p.adults, p.kids),
        meals: meals.length, recipes: new Set(meals.map((m) => m.recipeId)).size, ingredients: b.rows.length,
      },
    };
  }

  /** One meal: the recipe with its grams, nutrition, allergens, the user's stars and the swaps that fit them. */
  async getMealDetail(userId: string, date: string, slot: Slot): Promise<MealDetail> {
    const [p, t] = await Promise.all([this.profile(userId), this.target(userId)]);
    const m = await this.db.meal.findUnique({
      where: { userId_date_slot: { userId, date: toDate(date), slot } },
      include: { recipe: true, ingredients: { include: { ingredient: true } } },
    });
    if (!m) throw new NotFoundException(`No ${slot} planned on ${date}.`);
    const rating = await this.db.recipeRating.findUnique({ where: { userId_recipeId: { userId, recipeId: m.recipeId } } });
    const sum = (k: 'carbsG' | 'fatG') => Math.round(m.ingredients.reduce((s, i) => s + (Number(i.ingredient[k]) * i.grams) / 100, 0));
    let swaps: MealDetail['swaps'] = [];
    if (m.recipe.source === 'template') {
      const mi = await this.menuInput(userId, mondayOf(date));
      const r = fromId(m.recipeId, mi.templates, mi.book), tpl = r && mi.templates.find((x) => x.id === r.templateId);
      if (r && tpl)
        swaps = tpl.slots
          .map((s) => ({ key: s.key, current: r.choices[s.key]!, options: s.options.filter((id) => mi.book[id] && allowed(mi.book[id]!, mi.prefs)).map((id) => ({ ingredientId: id, name: mi.book[id]!.name })) }))
          .filter((s) => s.options.length > 1);
    }
    return {
      date, slot, recipeId: m.recipeId, name: m.recipe.name, subtitle: m.recipe.subtitle, minutes: m.recipe.minutes,
      steps: m.recipe.steps as string[], utensils: m.recipe.utensils, source: m.recipe.source as 'template' | 'claude',
      showNumbers: !p.noNumbers, share: Math.round((m.kcalTarget / t.kcal) * 100) / 100,
      nutrition: { kcal: m.kcal, proteinG: m.proteinG, carbsG: sum('carbsG'), fatG: sum('fatG') },
      ingredients: m.ingredients.sort((a, b) => b.grams - a.grams).map((i) => ({ ingredientId: i.ingredientId, name: i.ingredient.name, grams: i.grams, allergens: i.ingredient.allergens })),
      eaten: m.eaten, note: m.note, kcalInstead: m.kcalInstead, stars: rating?.stars ?? null, swaps,
    };
  }

  /** Clears a week that hasn't started, so it can be planned another way (Claude, or the quick plan). */
  async clearWeek(userId: string, weekStart: string) {
    const monday = mondayOf(weekStart);
    if (monday <= today()) throw new BadRequestException('Only a week that hasn\'t started can be cleared.');
    const r = await this.db.meal.deleteMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } } });
    return { ok: true, removed: r.count };
  }

  // ---------- training ----------

  /**
   * The workout of a day, of the type asked (by default the program's: gym, or no-excuse for a user training at home).
   * Built from the program, fitted to the user (pain, priority muscles, session length) with progression from last time.
   * Saved the first time it is opened on or before its day; a future day is a preview (id null), so its loads aren't
   * fixed before the sessions in between are done. null on a rest day, unless a no-excuse session is asked for.
   */
  async workoutFor(userId: string, date: string, p: DayProgram, type?: WorkoutType): Promise<WorkoutDraft | null> {
    const day = await this.db.workout.findMany({ where: { userId, date: toDate(date) }, include: WORKOUT_INCLUDE });
    const t = type ?? day.find((w) => w.status === 'done')?.type ?? defaultType(p, date);
    if (!t) return null;
    const saved = day.find((w) => w.type === t);
    if (saved) return toDraft(saved);
    const tplId = templateFor(p, date, t);
    if (!tplId) return null;
    const [tpl, catalog] = await Promise.all([
      this.db.workoutTemplate.findUnique({ where: { id: tplId }, include: { exercises: { orderBy: { order: 'asc' } } } }),
      this.db.exercise.findMany({ include: { videos: true } }),
    ]);
    if (!tpl) return null;
    const byId = new Map(catalog.map((e) => [e.id, e]));
    const { session } = adaptSession(
      { type: tpl.type, rounds: tpl.rounds, items: tpl.exercises.map((x) => ({ exercise: byId.get(x.exerciseId)!, sets: x.sets, restS: x.restS, workS: x.workS, key: x.order })) },
      catalog.filter((e) => e.home === (tpl.type === 'no_excuse')), { pain: p.pain, priorities: p.priorities, sessionMin: p.sessionMin },
    );
    const rows = [];
    for (const [order, item] of session.items.entries()) {
      const x = tpl.exercises.find((r) => r.order === item.key)!, exerciseId = item.exercise.id;
      const last = await this.db.workoutExercise.findFirst({
        where: { exerciseId, workout: { userId, date: { lt: toDate(date) }, ...(t === 'no_excuse' ? { status: 'done' as const } : {}) } },
        orderBy: { workout: { date: 'desc' } }, include: { workout: { include: { sets: true } } },
      });
      const sets = item.sets ?? 1, repsMax0 = x.repsMax ?? 12;
      let load = n(x.loadKg), repsMin = x.repsMin ?? 8, workS = item.workS;
      if (last && t === 'no_excuse') workS = nextInterval(last.workS ?? workS ?? 30, last.workout.feltEasy ?? false).workS;
      if (last && t === 'gym') {
        const done = last.workout.sets.filter((s) => s.exerciseId === exerciseId).map((s) => ({ reps: s.repsDone ?? 0, loadKg: n(s.loadDone) ?? 0, rir: s.rir, done: s.done }));
        const next = nextSession({ exerciseId, body: isLower(item.exercise.muscle) ? 'lower' : 'upper', sets, loadKg: n(last.loadKg) ?? 0, repsMin: last.repsMin, repsMax: last.repsMax }, done.length ? done : null);
        load = n(last.loadKg) === null ? null : next.loadKg;
        repsMin = next.repsTarget;
      }
      rows.push({ order, exerciseId, sets, repsMin, repsMax: Math.max(repsMin, repsMax0), loadKg: load, restS: item.restS, rir: x.rir ?? RULES.topRir, workS });
    }
    const data = { userId, date: toDate(date), type: t, templateId: tpl.id, name: tpl.name, rounds: session.rounds };
    if (date > today()) {
      return {
        id: null, date, type: t, name: tpl.name, status: 'planned', note: null, rounds: session.rounds, feltEasy: null, sets: [],
        exercises: rows.map((r) => ({ ...r, exercise: exerciseView(byId.get(r.exerciseId)!) })),
      };
    }
    try {
      return toDraft(await this.db.workout.create({ data: { ...data, exercises: { create: rows } }, include: WORKOUT_INCLUDE }));
    } catch (e) {
      // Opened twice at once: the other request saved it.
      const w = await this.db.workout.findUnique({ where: { userId_date_type: { userId, date: toDate(date), type: t } }, include: WORKOUT_INCLUDE });
      if (!w) throw e;
      return toDraft(w);
    }
  }

  // ---------- logs ----------

  async logSteps(userId: string, date: string, steps: number): Promise<void> {
    const p = await this.profile(userId);
    const before = await this.db.dailyLog.findUnique({ where: { userId_date: { userId, date: toDate(date) } } });
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { steps }, create: { userId, date: toDate(date), steps } });
    // Once a day, when the day's steps first reach the daily cap.
    if (steps >= p.stepCap && (before?.steps ?? 0) < p.stepCap) this.activity.emit(userId, 'steps_target_hit', 'hit the step target');
  }

  async logWeight(userId: string, date: string, kg: number): Promise<void> {
    await this.profile(userId);
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { weightKg: kg }, create: { userId, date: toDate(date), weightKg: kg } });
  }

  /**
   * The user says the open phase's goal is reached (or takes it back): the body they wanted in fat loss or reset, their fat
   * tolerance in lean bulk, or wants to start building at Step Zero. The next nightly decision moves on (fat loss → reverse diet,
   * lean bulk → reset, reset → reverse, Step Zero → lean bulk).
   */
  async setPhaseGoal(userId: string, reached: boolean) {
    const p = await this.profile(userId);
    const open = await this.db.phase.findFirst({ where: { userId, endedAt: null }, orderBy: { startedAt: 'desc' } });
    if (!open) throw new NotFoundException('No phase: finish onboarding first.');
    if (open.phase === 'lean_bulk') await this.db.phase.update({ where: { id: open.id }, data: { fatToleranceReached: reached } });
    else if (['deficit_down', 'deficit_up', 'reset'].includes(open.phase) || (open.phase === 'step_zero' && !p.noNumbers)) await this.db.phase.update({ where: { id: open.id }, data: { compositionReached: reached } });
    else throw new BadRequestException('This phase ends on its own: the engine reads your weight trend.');
    return { phase: open.phase, goalReached: reached };
  }

  async logFatigue(userId: string, date: string, signals: string[]) {
    await this.profile(userId);
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { fatigue: signals }, create: { userId, date: toDate(date), fatigue: signals } });
  }

  /** My data. */
  async getProgress(userId: string, from: string, to: string) {
    await this.profile(userId);
    return buildProgress(this.db, userId, from, to);
  }

  async addContextNote(userId: string, text: string, source: 'chat' | 'mcp'): Promise<void> {
    await this.profile(userId);
    await this.db.contextNote.create({ data: { userId, source, type: 'free_text', text } });
  }

  /** Settings > "Your plan". */
  async getSettings(userId: string): Promise<PlanSettings> {
    const [p, w, notes] = await Promise.all([
      this.profile(userId),
      this.db.dailyLog.findFirst({ where: { userId, weightKg: { not: null } }, orderBy: { date: 'desc' } }),
      this.db.contextNote.findMany({ where: { userId, active: true }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    return {
      mealsPerDay: p.mealsPerDay as 1 | 2 | 3, weeklyBudgetEur: Number(p.weeklyBudgetEur), weightKg: w?.weightKg ? Number(w.weightKg) : null,
      notes: notes.map((n) => ({ id: n.id, text: n.text, createdAt: n.createdAt.toISOString() })),
    };
  }

  /** Changes apply to the weeks planned from now on; a week already planned keeps its meals. */
  async updateSettings(userId: string, i: { mealsPerDay?: number; weeklyBudgetEur?: number }): Promise<PlanSettings> {
    await this.profile(userId);
    await this.db.profile.update({ where: { userId }, data: { ...(i.mealsPerDay !== undefined ? { mealsPerDay: i.mealsPerDay } : {}), ...(i.weeklyBudgetEur !== undefined ? { weeklyBudgetEur: i.weeklyBudgetEur } : {}) } });
    return this.getSettings(userId);
  }

  /** "Forget this": the coach stops using the note (kept in the export, like every other record). */
  async forgetNote(userId: string, id: string): Promise<void> {
    const r = await this.db.contextNote.updateMany({ where: { id, userId, active: true }, data: { active: false } });
    if (r.count === 0) throw new NotFoundException('Nothing to forget.');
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
    const previous = await this.db.phase.findFirst({ where: { userId, endedAt: { not: null } }, orderBy: { startedAt: 'desc' }, select: { phase: true } });
    const weight = await this.latestWeight(userId);
    const floor = kcalFloor(bodyOf(p, weight, date));
    const fatigue = new Set(logs.flatMap((l) => l.fatigue)).size;
    const lastChange = t.validFrom > phase.startedAt ? t.validFrom : phase.startedAt;
    const trend = weightTrend(logs.filter((l) => l.weightKg !== null).map((l) => ({ date: iso(l.date), kg: Number(l.weightKg) })), date);
    const d = decide({
      phase: phase.phase as PhaseName, goal: p.goal as Goal, kcal: t.kcal, maintenanceKcal: phase.maintenanceKcal, floorKcal: floor,
      lastChangeAt: lastChange.toISOString(), lastKcalDelta: t.validFrom > phase.startedAt ? (t.kcalDelta as -200 | 0 | 200) : 0,
      phaseStartedAt: phase.startedAt.toISOString(), fatigueSignals: fatigue,
      compositionReached: phase.compositionReached, fatToleranceReached: phase.fatToleranceReached, noDeficit: p.noNumbers,
      previousPhase: (previous?.phase as PhaseName | undefined) ?? null,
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
        // The phase's name says what the user is working on (fat loss…): friends only learn that a new phase started.
        this.activity.emit(userId, 'phase_changed', 'started a new phase of the plan');
      } else if (d.maintenanceKcal !== phase.maintenanceKcal) {
        await tx.phase.update({ where: { id: phase.id }, data: { maintenanceKcal: d.maintenanceKcal } });
      }
      if (next) await tx.nutritionTarget.create({ data: { userId, ...next, floorKcal: floor, kcalDelta: d.kcalDelta, reason: d.reason } });
      await tx.engineDecision.create({ data: { userId, kind: 'daily_decision', before: { phase: phase.phase, kcal: t.kcal }, after: { phase: d.phase, kcal }, applied: next !== null || d.phase !== phase.phase, reason: d.reason } });
    });
    if (kcal !== t.kcal) await this.resizeMeals(userId, addDays(date, 1));
    const balance = await this.balanceWeek(userId, date, floor, kcal);
    return { phase: d.phase, kcal, kcalDelta: kcal - t.kcal, reason: d.reason, trend, balance };
  }

  /**
   * Calories are a weekly total (guide FAQ: "il s'agit d'un total et d'une moyenne à la semaine"): after `date` ends, the
   * days left this week are sized so the week lands on the daily target × 7. Cooked meals count as planned, skipped ones
   * at what was eaten instead, unknowns as planned; a day with no meal planned counts as on target. Never under the floor.
   * The daily target itself doesn't move: next week starts from it again.
   */
  async balanceWeek(userId: string, date: string, floorKcal: number, dailyKcal: number): Promise<{ kcal: number; reason: string } | null> {
    const monday = mondayOf(date), sunday = addDays(monday, 6), tomorrow = addDays(date, 1);
    if (date >= sunday) return null;
    const meals = await this.db.meal.findMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(sunday) } }, select: { date: true, eaten: true, kcal: true, kcalInstead: true, kcalTarget: true } });
    const on = (d: string) => meals.filter((m) => iso(m.date) === d);
    const soFar = weekDays(monday).filter((d) => d <= date).map((d) => (on(d).length ? loggedDayKcal(on(d)) : dailyKcal));
    const next = on(tomorrow);
    if (!next.length) return null; // nothing planned for the days left: nothing to size
    const kcal = weeklyBalance(dailyKcal, soFar, next.reduce((s, m) => s + m.kcalTarget, 0), floorKcal);
    if (kcal === null) return null;
    await this.resizeMeals(userId, tomorrow, { to: sunday, kcal });
    const off = soFar.reduce((a, b) => a + b, 0) - dailyKcal * soFar.length;
    const reason = off === 0
      ? `Back on your weekly total: the days left this week return to ${kcal.toLocaleString('en-GB')} kcal.`
      : `So far this week you ate ${Math.abs(off).toLocaleString('en-GB')} kcal ${off > 0 ? 'more' : 'less'} than planned: the days left get ${kcal.toLocaleString('en-GB')} kcal a day to land on your weekly total.`;
    await this.db.engineDecision.create({ data: { userId, kind: 'weekly_balance', before: { kcal: dailyKcal }, after: { kcal }, applied: true, reason } });
    return { kcal, reason };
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
