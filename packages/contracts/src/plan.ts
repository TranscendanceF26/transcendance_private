// Owned by plan (Goal 1). The engine as other pillars see it, and the events it publishes.
import { z } from 'zod';

export type ISODate = string; // 'YYYY-MM-DD'
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD format');

export interface PlannedExercise { exerciseId: string; name: string; sets: number; repsMin: number; repsMax: number; loadKg: number | null; restS: number; rir: number }
export interface PlannedMeal { slot: 'breakfast' | 'lunch' | 'dinner'; recipeId: string; name: string; steps: string[]; kcal: number; proteinG: number; ingredients: { ingredientId: string; name: string; grams: number }[] }

export interface TodayPlan {
  date: ISODate;
  targets: { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number; steps: number };
  workout: { id: string | null; type: 'gym' | 'no_excuse'; name: string; exercises: PlannedExercise[] } | null; // id null: a future day's preview
  meals: PlannedMeal[];
}

export interface WeekReview {
  weekStart: ISODate;
  workouts: { planned: number; done: number; missed: { date: ISODate; name: string; reason: string | null }[] };
  meals: { skipped: { date: ISODate; slot: string; reason: string | null }[]; notes: string[] };
  pain: { date: ISODate; area: string; exercise: string | null }[];
  weight: { trendKgPerWeek: number; onPace: boolean };
  steps: { weeklyTarget: number; done: number };
  groceries: { spentEur: number; budgetEur: number };
}

export interface RecipeFilter { maxMinutes?: number; diet?: string; exclude?: string[] }
export interface RecipeSummary { id: string; name: string; subtitle: string; minutes: number; tags: string[]; costPerPortionEur: number; hasPhoto: boolean }

/**
 * What the user's Claude needs to plan their week of meals (get_meal_brief): the calories and protein of every meal,
 * what they eat, their budget and store, and what they thought of recent dishes. Claude writes the recipes; the
 * engine keeps the numbers.
 */
export interface MealBrief {
  weekStart: ISODate;
  /** false after an eating-disorder answer: plan with the numbers, but never tell them to the user. */
  showNumbers: boolean;
  daily: { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number };
  /** One entry per meal of the day. Lunch and dinner are the same size every day. */
  meals: { slot: MealSlotName; kcal: number; proteinG: number }[];
  diet: 'omnivore' | 'pescatarian' | 'vegetarian' | 'vegan' | 'halal';
  allergens: string[];
  dislikes: string[];
  maxMinutes: number;
  budgetEur: number;
  store: string | null;
  /** Dishes of the last two weeks, to avoid repeating them. */
  recentDishes: string[];
  ratings: { name: string; stars: number }[];
  /** What the user said about meals ("too much rice", "loved the curry"). */
  feedback: string[];
  /** How to fill set_week_meal_plan. */
  howTo: string[];
}
export type MealSlotName = 'breakfast' | 'lunch' | 'dinner';

const ean = z.string().regex(/^\d{8,14}$/, 'An EAN is 8 to 14 digits (the gtin from the Carrefour search)');
const per100g = z.object({
  kcal: z.number().min(0).max(950), proteinG: z.number().min(0).max(100), fatG: z.number().min(0).max(100),
  carbsG: z.number().min(0).max(100), fibreG: z.number().min(0).max(100).optional(),
});
/** A product Claude found in the Carrefour MCP (search_products), as the shop shows it. */
export const shopProduct = z.object({
  ean,
  name: z.string().min(2).max(120),
  /** The shop's packaging text, e.g. "la barquette de 720g". */
  packaging: z.string().max(120),
  /** Grams in one pack, only when the packaging text has no weight ("la pièce"). */
  packG: z.number().int().min(1).max(20_000).optional(),
  priceEur: z.number().min(0).max(200),
  /** null = plant-based. */
  animal: z.enum(['meat', 'pork', 'poultry', 'fish', 'shellfish', 'egg', 'dairy']).nullable(),
  allergens: z.array(z.string().max(40)).max(14).default([]),
  /** Per 100 g as sold, from the pack. Only used when Open Food Facts has no values for the EAN; checked for plausibility. */
  nutrition: per100g.optional(),
  /** Oil, spices, sauces: bought once, lasts weeks. */
  pantry: z.boolean().default(false),
});
/** One portion as written by Claude. The engine re-sizes `protein` and `carb` items so every meal hits its calories. */
export const claudeRecipe = z.object({
  key: z.string().min(1).max(40),
  name: z.string().min(2).max(100),
  subtitle: z.string().max(140).default(''),
  minutes: z.number().int().min(1).max(240),
  steps: z.array(z.string().min(2).max(400)).min(1).max(12),
  items: z.array(z.object({ ean, grams: z.number().min(1).max(1500), role: z.enum(['protein', 'carb', 'fixed']) })).min(1).max(20),
});
/** The week Claude planned: products from the shop, recipes made of them, and which recipe goes where. */
export const weekMealPlanInput = z.object({
  weekStart: isoDate,
  products: z.array(shopProduct).min(1).max(80),
  recipes: z.array(claudeRecipe).min(1).max(21),
  /** Monday first. A recipe key per meal the user eats (see the brief's meals). */
  days: z.array(z.object({ breakfast: z.string().max(40).optional(), lunch: z.string().max(40).optional(), dinner: z.string().max(40).optional() })).length(7),
});
export type WeekMealPlanInput = z.infer<typeof weekMealPlanInput>;
export interface CartLine { ean: string; name: string; packs: number; eur: number }
export interface WeekMealPlanResult {
  saved: boolean;
  dailyKcal: number;
  dailyProteinG: number;
  basketEur: number;
  /** Why the plan was refused, in one sentence. */
  refused?: string;
  /** Each product or recipe the engine refused, with why and what to do. */
  problems: { ean?: string; recipe?: string; reason: string }[];
  /** What to add to the Carrefour cart (add_to_cart): EAN × packs. Pantry items the user may already have are included. */
  cart: CartLine[];
  /** The meals as saved, with the grams the engine sized for this user. */
  meals: { date: ISODate; slot: MealSlotName; recipe: string; kcal: number; proteinG: number; items: { name: string; grams: number }[] }[];
}

/** The user (in the app) picks dinners from the generated menu; the engine fills lunches and breakfasts. */
export const pickWeekInput = z.object({
  weekStart: isoDate,
  dinners: z.array(z.string().max(120)).length(7),
  lunchRule: z.enum(['yesterday_dinner', 'same_as_dinner']),
});
export type PickWeekInput = z.infer<typeof pickWeekInput>;

export type ProposedChange =
  | { kind: 'swap_exercise'; date: ISODate; from: string; to: string; reason: string }
  | { kind: 'set_reps'; exerciseId: string; sets: number; repsMin: number; repsMax: number; loadKg: number | null }
  | { kind: 'portion_shift'; slot: string; moreG: Record<string, number>; lessG: Record<string, number> }
  | { kind: 'kcal_target'; kcal: number; reason: string };
/** `reason` explains a refusal, e.g. "under your safe minimum (1,770 kcal)". */
export interface ChangeResult { change: ProposedChange; applied: boolean; reason: string }

export interface ShoppingList {
  /** people: portions bought of every meal (the user, other adults, children at 0.6). */
  weekStart: ISODate; budgetEur: number; store: string | null; totalEur: number; people: number;
  items: { ean: string | null; name: string; packaging: string | null; grams: number; packs: number; packG: number; estEur: number }[];
}

/** Onboarding answers (docs/prototype/onboarding.html: 17 questions in 4 stages). */
export const PROTEINS = ['beef', 'chicken', 'fish', 'eggs', 'tofu', 'lentils'] as const;
export const AVOID = ['gluten', 'milk', 'eggs', 'fish', 'shellfish', 'nuts', 'peanuts', 'pork'] as const;
export const DINNER_STYLES = ['pasta', 'bowl', 'skillet', 'tray', 'curry', 'stew', 'eggs', 'salad'] as const;
export const FLAVOURS = ['herbs', 'spicy', 'cheesy', 'smoky', 'sweet'] as const;
export const MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'glutes', 'quads', 'hams', 'calves', 'abs'] as const;
export const PAINS = ['knee', 'back', 'shoulder', 'wrist', 'neck', 'hip'] as const;
const thumbs = <T extends readonly [string, ...string[]]>(keys: T) => z.partialRecord(z.enum(keys), z.union([z.literal(1), z.literal(-1)])).default({});

export const onboardingInput = z.object({
  // About you
  goal: z.enum(['lose', 'muscle', 'fit', 'unsure']),
  sex: z.enum(['m', 'f']),
  birthYear: z.number().int().min(1920).max(2012),
  heightCm: z.number().int().min(120).max(230),
  weightKg: z.number().min(30).max(300),
  usualSteps: z.number().int().min(0).max(50_000),
  job: z.enum(['desk', 'stand', 'phys']),
  sleepH: z.number().min(3).max(12).nullable().default(null),
  // Training
  experience: z.number().int().min(0).max(3).default(1), // 0 never · 1 < 1 year · 2 1–3 years · 3 > 3 years
  place: z.enum(['full', 'basic', 'home']).default('full'),
  trainingDays: z.array(z.number().int().min(0).max(6)).max(7),
  sessionMin: z.union([z.literal(30), z.literal(45), z.literal(60), z.literal(75)]).default(60),
  priorities: z.array(z.enum(MUSCLES)).max(3).default([]),
  pain: z.array(z.enum(PAINS)).max(6).default([]),
  // Food
  mealsPerDay: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  diet: z.enum(['omnivore', 'pescatarian', 'vegetarian', 'vegan', 'halal']),
  /** The app's "anything to avoid" tiles; the API turns them into allergens and dislikes. */
  avoid: z.array(z.enum(AVOID)).max(AVOID.length).default([]),
  /** Allergen names as the catalog writes them ("Gluten", "Milk"…), for callers that send them directly. */
  allergens: z.array(z.string().max(40)).max(20).default([]),
  /** Ingredient ids. */
  dislikes: z.array(z.string().max(40)).max(50).default([]),
  proteins: thumbs(PROTEINS),
  dinners: thumbs(DINNER_STYLES),
  flavours: thumbs(FLAVOURS),
  maxMinutes: z.number().int().min(10).max(120),
  batchCook: z.boolean().default(true),
  adults: z.number().int().min(1).max(6).default(1),
  kids: z.number().int().min(0).max(6).default(0),
  weeklyBudgetEur: z.number().min(10).max(1000),
  shop: z.enum(['drive', 'delivery', 'self']).default('drive'),
  store: z.string().max(80).nullable().default(null),
  // Health check and consent (GDPR art. 9)
  health: z.object({
    adult: z.literal(true, { error: 'Stepzero is for adults.' }),
    medicalCondition: z.boolean(),
    /** "yes" → no calorie numbers, no deficit phase. "skip" counts as no. */
    eatingDisorder: z.enum(['no', 'yes', 'skip']),
    consent: z.literal(true, { error: 'We need your consent to use your health data.' }),
    terms: z.literal(true, { error: 'Accept the Terms and the Privacy Policy.' }),
  }).default({ adult: true, medicalCondition: false, eatingDisorder: 'no', consent: true, terms: true }),
});
export type OnboardingInput = z.infer<typeof onboardingInput>;
export type OnboardingAnswers = z.input<typeof onboardingInput>;

/** GET /api/plan/status: the app sends users without a plan to onboarding. */
export interface PlanStatus { onboarded: boolean; showNumbers: boolean }

/** What the results page shows, computed by the engine (not estimated in the browser). */
export interface OnboardingResult {
  /** false after an eating-disorder "yes": the app shows no calorie or macro numbers. */
  showNumbers: boolean;
  targets: { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number };
  stepCap: number;
  /** The phases ahead, the first one is now. */
  journey: { phase: string; title: string; text: string }[];
  reason: string;
  trainingWeek: TrainingWeek;
  /** The first week's dinners, already sized for the targets. */
  dinners: { date: ISODate; name: string; recipeId: string }[];
  basketEur: number;
  budgetEur: number;
}

/** A dish on the weekly menu (the generator's output, sized for the user). */
export interface MenuDish { id: string; name: string; subtitle: string; minutes: number; tags: string[]; kcal: number; proteinG: number; costEur: number }
export const swapDishInput = z.object({ date: isoDate, slot: z.enum(['breakfast', 'lunch', 'dinner']), swap: z.string().max(40), ingredientId: z.string().max(40) });
export const rateDishInput = z.object({ recipeId: z.string().max(120), stars: z.number().int().min(1).max(5) });
/** The weekly self-check of My data: deficit signals the user ticks (2+ in fat loss = climb back to maintenance). */
export const FATIGUE_SIGNALS = ['food_obsession', 'performance_drop', 'fatigue', 'poor_sleep'] as const;
export type FatigueSignal = (typeof FATIGUE_SIGNALS)[number];
export const fatigueInput = z.object({ date: isoDate, signals: z.array(z.enum(FATIGUE_SIGNALS)).max(4) });

// ---------- tracking: sets, workouts, meals ----------

/** One set as done. For a no-excuse (timed) exercise, repsDone is the seconds of work. */
export const logSetInput = z.object({
  exerciseId: z.string().max(80),
  setNo: z.number().int().min(1).max(12),
  repsDone: z.number().int().min(0).max(300),
  loadKg: z.number().min(0).max(500).nullable(),
  rir: z.number().int().min(0).max(5).nullable().default(null),
});
export type LogSetInput = z.infer<typeof logSetInput>;
export const finishWorkoutInput = z.object({ note: z.string().max(300).optional(), easy: z.boolean().optional() });
export const skipWorkoutInput = z.object({ reason: z.string().max(300).optional() });
/** A skipped meal carries what was eaten instead, in kcal (the user's estimate, or Claude's from what they describe): the
 * engine needs the day's real intake, not a zero. */
export const markMealInput = z.object({
  date: isoDate, slot: z.enum(['breakfast', 'lunch', 'dinner']), eaten: z.boolean(), reason: z.string().max(300).optional(),
  kcal: z.number({ error: 'Enter the calories as a number.' }).int('Enter a whole number of calories.').min(0, 'Calories can’t be negative.').max(5000, 'That’s more than 5,000 kcal for one meal: check the number.').optional(),
});

export const workoutType = z.enum(['gym', 'no_excuse']);
export const workoutDayQuery = z.object({ type: workoutType.optional() });

/** A workout with what was logged so far. id is null for a future day: a preview, created on the day with the latest results. */
export interface WorkoutDetail {
  id: string | null; date: ISODate; type: 'gym' | 'no_excuse'; name: string; status: 'planned' | 'done' | 'missed'; note: string | null;
  /** No-excuse: rounds of the circuit, and the "felt easy?" answer once finished. */
  rounds: number | null; feltEasy: boolean | null;
  exercises: (PlannedExercise & {
    /** No-excuse: seconds of work (restS is then the rest after it). */
    workS: number | null; muscle: string | null; cue: string | null; videoUrl: string | null;
    logged: { setNo: number; repsDone: number | null; loadKg: number | null; rir: number | null }[];
    /** The sets of the last workout with this exercise. */
    lastTime: { date: ISODate; sets: { reps: number | null; loadKg: number | null }[] } | null;
  })[];
}
/** What finishing a workout changes for next time, per exercise (the double progression; seconds of work for no-excuse). */
export interface WorkoutResult { workoutId: string; status: 'done'; next: { exerciseId: string; name: string; loadKg: number | null; repsTarget: number; change: 'load_up' | 'same_load' | 'more_reps'; reason: string }[] }
/**
 * The training week, Monday to Sunday. A training day follows the program (gym, or no-excuse when the user trains at
 * home); a rest day can still have an optional no-excuse session. A day's workout is created the first time it is opened.
 */
export interface TrainingWeek {
  weekStart: ISODate;
  days: { date: ISODate; rest: boolean; type: 'gym' | 'no_excuse' | null; name: string; workoutId: string | null; status: 'planned' | 'done' | 'missed' }[];
}

// ---------- My meals ----------

export type MealSlot = 'breakfast' | 'lunch' | 'dinner';
/** One week of meals for My meals. planned false: nothing yet (next week before the user asks), days are empty. */
export interface MealsWeek {
  weekStart: ISODate; planned: boolean; by: 'engine' | 'user' | 'claude' | null; showNumbers: boolean; batchCook: boolean;
  /** Today's targets, for "x kcal · y g protein" (hidden when showNumbers is false). */
  daily: { kcal: number; proteinG: number };
  days: { date: ISODate; meals: { slot: MealSlot; recipeId: string; name: string; subtitle: string; minutes: number; kcal: number; proteinG: number; eaten: boolean | null }[] }[];
  basket: { totalEur: number; budgetEur: number; people: number; meals: number; recipes: number; ingredients: number } | null;
}
/** One meal with its recipe, grams and what can be swapped. */
export interface MealDetail {
  date: ISODate; slot: MealSlot; recipeId: string; name: string; subtitle: string; minutes: number; steps: string[]; utensils: string[];
  source: 'template' | 'claude'; showNumbers: boolean;
  /** Share of the day's calories this meal is sized for (0–1). */
  share: number;
  nutrition: { kcal: number; proteinG: number; carbsG: number; fatG: number };
  ingredients: { ingredientId: string; name: string; grams: number; allergens: string[] }[];
  eaten: boolean | null; note: string | null; stars: number | null;
  /** Skipped: the kcal eaten instead, as logged (null: not given). */
  kcalInstead: number | null;
  /** HelloFresh-style swaps: each slot of the dish and the ingredients that fit the user. Empty for Claude's recipes. */
  swaps: { key: string; current: string; options: { ingredientId: string; name: string }[] }[];
}

// ---------- My data ----------

export const progressQuery = z.object({ from: isoDate.optional(), to: isoDate.optional() });
export interface Progress {
  from: ISODate; to: ISODate;
  /** false after an eating-disorder answer: the app hides calorie and macro numbers. */
  showNumbers: boolean;
  kpis: {
    stepsToday: number; stepsPerRemainingDay: number; weeklyStepTarget: number; stepsThisWeek: number;
    weightKg: number | null; weightAvg7Kg: number | null; weightTrendKgPerWeek: number | null;
    targets: { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number };
  };
  /** The calorie journey: every phase so far, the open one last. */
  journey: { phase: string; from: ISODate; to: ISODate | null }[];
  /** One row per day of the range. kcalEaten: the meals marked eaten (null if none marked). */
  days: { date: ISODate; weightKg: number | null; weightAvg7Kg: number | null; steps: number | null; stepTarget: number; kcalTarget: number | null; kcalEaten: number | null; workout: 'done' | 'missed' | 'planned' | null }[];
  /** The engine's decisions, newest first, with their reason. */
  decisions: { at: string; kind: string; applied: boolean; reason: string }[];
  /** The open phase, about now whatever the range. null before onboarding made one. */
  now: {
    phase: string; since: ISODate; week: number; maintenanceKcal: number | null;
    /** 7-day average weight when the phase started, and the change since (kg). */
    weightAtStartKg: number | null; weightChangeKg: number | null;
    /** The user said the phase's goal is reached (body composition, or fat tolerance in lean bulk): the next night moves on. */
    goalReached: boolean;
    /** Whether this phase ends on the user's word (fat loss, reset, lean bulk). */
    canReachGoal: boolean;
  } | null;
  /** The phases planned for the user's goal (onboarding's journey), in order. */
  path: { phase: string; title: string; text: string }[];
  /** The fatigue self-check: what was ticked today, distinct signals over the last 7 days, and how many make the engine act (null: not in this phase). */
  fatigue: { today: FatigueSignal[]; week: number; limit: number | null };
}

export const phaseGoalInput = z.object({ reached: z.boolean() });

export const logStepsInput = z.object({ date: isoDate, steps: z.number().int().min(0).max(100_000) });
export const logWeightInput = z.object({ date: isoDate, kg: z.number().min(30).max(300) });

// ---------- Ask the coach ----------

/** Claude (MCP) and the in-app chat propose changes in this shape; the engine applies or refuses each one. */
export const proposedChangeInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('swap_exercise'), date: isoDate, from: z.string().max(80), to: z.string().max(80), reason: z.string().max(300) }),
  z.object({ kind: z.literal('set_reps'), exerciseId: z.string().max(80), sets: z.number().int(), repsMin: z.number().int(), repsMax: z.number().int(), loadKg: z.number().nullable() }),
  z.object({ kind: z.literal('portion_shift'), slot: z.string().max(20), moreG: z.record(z.string(), z.number()), lessG: z.record(z.string(), z.number()) }),
  z.object({ kind: z.literal('kcal_target'), kcal: z.number().int().min(800).max(6000), reason: z.string().max(300) }),
]);
export const proposeChangesInput = z.object({ changes: z.array(proposedChangeInput).min(1).max(20) });
/** add_context_note: one thing the plan should remember (an injury, a dislike, a schedule limit). */
export const addNoteInput = z.object({ text: z.string().trim().min(3).max(500) });

/** Settings > "Your plan": what the user may change after onboarding (the rest is the plan's to decide). */
export const planSettingsInput = z.object({
  mealsPerDay: z.number().int().min(1).max(3).optional(),
  weeklyBudgetEur: z.number().min(10).max(500).optional(),
}).refine((v) => v.mealsPerDay !== undefined || v.weeklyBudgetEur !== undefined, { message: 'Nothing to change.' });
export interface PlanSettings {
  mealsPerDay: 1 | 2 | 3;
  weeklyBudgetEur: number;
  /** Latest morning weight, null before the first weigh-in. */
  weightKg: number | null;
  /** What the coach remembers (active notes), newest first. */
  notes: { id: string; text: string; createdAt: string }[];
}

/** A chat thread is about one workout ("YYYY-MM-DD:gym" or ":no_excuse") or one meal ("YYYY-MM-DD:dinner"): the refId. */
export const coachThread = z.enum(['workout', 'meal']);
export type CoachThread = z.infer<typeof coachThread>;
export const coachAsk = z.object({ thread: coachThread, refId: z.string().min(1).max(80), message: z.string().trim().min(1).max(1000) });
export type CoachAsk = z.infer<typeof coachAsk>;
export const COACH_NOTE_TYPES = ['injury', 'meal_feedback', 'schedule', 'free_text'] as const;

export interface CoachMessage { id: string; role: 'user' | 'assistant'; content: string; at: string }
export interface CoachHistory { messages: CoachMessage[]; /** messages left today */ left: number; limit: number; /** false when the server has no Claude API key */ available: boolean }
/** What the chat streams (Server-Sent Events, one JSON object per `data:` line). */
export type CoachEvent =
  | { type: 'text'; text: string }
  | { type: 'note'; noteType: string; text: string }
  | { type: 'changes'; results: ChangeResult[] }
  | { type: 'done'; left: number }
  | { type: 'error'; code: 'unavailable' | 'busy' | 'failed'; message: string };

export interface EnginePort {
  getTodayPlan(userId: string, date: ISODate): Promise<TodayPlan>;
  getWeekReview(userId: string, weekStart: ISODate): Promise<WeekReview>;
  /** Dishes generated for this user (diet, allergies, dislikes, cooking time), best first. */
  listRecipes(userId: string, filter: RecipeFilter): Promise<RecipeSummary[]>;
  getMealBrief(userId: string, weekStart: ISODate): Promise<MealBrief>;
  /** The week's meals: each day's meals with calories and protein, and the basket (this week is filled on first open). */
  getMealsWeek(userId: string, weekStart: ISODate): Promise<MealsWeek>;
  /** Claude's week: products checked (nutrition from Open Food Facts), grams sized to the calories, a cart to buy. */
  setWeekMealPlan(userId: string, input: WeekMealPlanInput): Promise<WeekMealPlanResult>;
  proposeChanges(userId: string, changes: ProposedChange[]): Promise<ChangeResult[]>;
  getShoppingList(userId: string, weekStart: ISODate): Promise<ShoppingList>;
  logSteps(userId: string, date: ISODate, steps: number): Promise<void>;
  logWeight(userId: string, date: ISODate, kg: number): Promise<void>;
  addContextNote(userId: string, text: string, source: 'chat' | 'mcp'): Promise<void>;
  /** My data: KPIs, journey, daily series and decision log for a date range. */
  getProgress(userId: string, from: ISODate, to: ISODate): Promise<Progress>;
}
/** NestJS injection token. Plan binds PlanEngine (apps/api/src/plan/plan-engine.ts) to it. */
export const ENGINE_PORT = 'ENGINE_PORT';

export type ActivityKind = 'workout_done' | 'workout_missed' | 'meals_on_target' | 'meals_off_target' | 'steps_target_hit' | 'phase_changed' | 'week_plan_ready';
export interface ActivityEvent {
  id: string;
  userId: string;
  at: string; // ISO datetime
  kind: ActivityKind;
  /** Ready to show, e.g. "finished Lower 2". Never a weight or a calorie number. */
  label: string;
  /** Misses are only shared if the user opted in (crew checks the preference). */
  isMiss: boolean;
  ref?: { workoutId?: string; recipeId?: string };
}
/** Event name on the NestJS EventEmitter. */
export const ACTIVITY_CREATED = 'activity.created';

// ---------- plan → crew: adherence (the Today board and the week ranking) ----------
// How someone is doing, never a weight or a calorie number. Plan provides it (bound to ADHERENCE_PORT in PlanModule);
// crew's board reads it and applies the sharing rule (someone who hides missed targets is not ranked).
export interface DayAdherence {
  userId: string;
  workout: { name: string; done: boolean } | null; // null = rest day (no workout planned)
  steps: number;            // 0 when not logged
  stepsTarget: number;
  mealsFollowed: number;    // meals marked eaten
  mealsPlanned: number;
  streakDays: number;       // perfect days in a row up to this day (today counts once it is perfect)
}
export interface WeekAdherence {
  userId: string;
  workoutsDone: number;
  workoutsPlanned: number;  // workouts of this week up to the day asked
  stepDaysHit: number;
  stepDaysPlanned: number;  // days of this week up to the day asked
  mealsFollowed: number;
  mealsPlanned: number;
}
export interface AdherencePort {
  /** One row per user who has a plan (users without one are left out). date: 'YYYY-MM-DD'. */
  getDay(userIds: string[], date: ISODate): Promise<DayAdherence[]>;
  /** weekStart: the Monday. Counts the days of that week up to today (all 7 for a past week). */
  getWeek(userIds: string[], weekStart: ISODate): Promise<WeekAdherence[]>;
}
// NestJS injection token. Plan binds PlanAdherence to it in PlanModule and exports it.
export const ADHERENCE_PORT = 'ADHERENCE_PORT';
