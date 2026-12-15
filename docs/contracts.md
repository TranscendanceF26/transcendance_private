# Contracts: the seams between pillars

These interfaces let each pillar be built alone. They are already in code in `packages/contracts/src/` (one file per pillar, owned by platform), except the two web-only ones, in `apps/web/src/app/registry.ts`. Until the real implementation is merged, the **consumer** writes a stub on their own side that returns the prototype's sample data.

Changing a contract = a PR that only changes `packages/contracts/` and this file, approved by the owners it affects.

## Who provides what to whom

| Seam | Provided by | Used by | Until it's merged, the user… |
|---|---|---|---|
| `CurrentUser` + `AuthGuard` | crew | everyone | gets the seeded dev user (`DEV_USER_ID` in `.env`) from platform's dev guard |
| `EnginePort` | plan | platform (public API, MCP) | merged: `PlanEngine` (`apps/api/src/plan/plan-engine.ts`) is bound to `ENGINE_PORT` in `PlanModule` |
| `ActivityEvent` (event bus) | plan | crew (feed, notifications) | emits fake events from a dev endpoint on their side |
| `AdherencePort` | plan | crew (Today board, week ranking) | uses `NoAdherence` (empty) or `FakeAdherence` (sample data, `DEV_ADHERENCE=true`) on their side |
| `UserDataProvider` (GDPR) | each pillar | platform (export, deletion) | aggregates whatever providers are registered |
| `SettingsSection` (web) | plan, platform | crew (Settings page) | shows only crew's own sections |
| `routes` registry (web) | each pillar | platform (app shell) | shows a placeholder page |

## Types (TypeScript, in `packages/contracts`)

```ts
// ---------- crew: identity ----------
export interface CurrentUser {
  id: string;            // uuid
  displayName: string;
  avatarUrl: string | null;
  locale: 'en' | 'fr' | 'es';
}

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  acceptTerms: termsSchema,
});
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.').max(128) });

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Enter your first name.').max(40, 'Name is too long (40 characters max).'),
    locale: z.enum(['en', 'fr', 'es']),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, { message: 'Choose a different password.', path: ['newPassword'] });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

// NestJS: `@UseGuards(AuthGuard)` on a controller, `@CurrentUserParam() user: CurrentUser` in a handler.
// Web: `useCurrentUser(): CurrentUser | null` from `apps/web/src/app/session.ts`.

// ---------- plan: the engine, as other pillars see it ----------
export type ISODate = string; // 'YYYY-MM-DD'

export interface TodayPlan {
  date: ISODate;
  targets: { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number; steps: number };
  workout: { id: string; type: 'gym' | 'no_excuse'; name: string; exercises: PlannedExercise[] } | null;
  meals: PlannedMeal[];
}
export interface PlannedExercise { exerciseId: string; name: string; sets: number; repsMin: number; repsMax: number; loadKg: number | null; restS: number; rir: number }
export interface PlannedMeal { slot: 'breakfast' | 'lunch' | 'dinner'; recipeId: string; name: string; kcal: number; proteinG: number; ingredients: { ingredientId: string; name: string; grams: number }[] }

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

// What the user's Claude needs to plan the week's meals (get_meal_brief).
export interface MealBrief {
  weekStart: ISODate; daily: { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number };
  meals: { slot: 'breakfast' | 'lunch' | 'dinner'; kcal: number; proteinG: number }[];
  diet: string; allergens: string[]; dislikes: string[]; maxMinutes: number; budgetEur: number; store: string | null;
  recentDishes: string[]; ratings: { name: string; stars: number }[]; feedback: string[]; howTo: string[];
}
// The week Claude planned with Carrefour products (zod: weekMealPlanInput).
export interface WeekMealPlanInput {
  weekStart: ISODate;
  products: { ean: string; name: string; packaging: string; packG?: number; priceEur: number; animal: Animal | null; allergens: string[]; nutrition?: Per100g; pantry: boolean }[];
  recipes: { key: string; name: string; subtitle: string; minutes: number; steps: string[]; items: { ean: string; grams: number; role: 'protein' | 'carb' | 'fixed' }[] }[];
  days: { breakfast?: string; lunch?: string; dinner?: string }[]; // 7, Monday first, recipe keys
}
export interface WeekMealPlanResult {
  saved: boolean; dailyKcal: number; dailyProteinG: number; basketEur: number; refused?: string;
  problems: { ean?: string; recipe?: string; reason: string }[];
  cart: { ean: string; name: string; packs: number; eur: number }[]; // for Carrefour's add_to_cart
  meals: { date: ISODate; slot: string; recipe: string; kcal: number; proteinG: number; items: { name: string; grams: number }[] }[];
}
// The app's menu picks (POST /api/plan/week/pick, plan only): { weekStart, dinners: string[7], lunchRule }.

export type ProposedChange =
  | { kind: 'swap_exercise'; date: ISODate; from: string; to: string; reason: string }
  | { kind: 'set_reps'; exerciseId: string; sets: number; repsMin: number; repsMax: number; loadKg: number | null }
  | { kind: 'portion_shift'; slot: string; moreG: Record<string, number>; lessG: Record<string, number> }
  | { kind: 'kcal_target'; kcal: number; reason: string };
export interface ChangeResult { change: ProposedChange; applied: boolean; reason: string } // reason explains a refusal, e.g. "under your safe minimum (1,770 kcal)"

export interface ShoppingList { weekStart: ISODate; budgetEur: number; store: string | null; totalEur: number; items: { ean: string | null; name: string; packaging: string | null; grams: number; packs: number; packG: number; estEur: number }[] }

export interface EnginePort {
  getTodayPlan(userId: string, date: ISODate): Promise<TodayPlan>;
  getWeekReview(userId: string, weekStart: ISODate): Promise<WeekReview>;
  listRecipes(userId: string, filter: RecipeFilter): Promise<RecipeSummary[]>; // dishes generated for this user, best first
  getMealBrief(userId: string, weekStart: ISODate): Promise<MealBrief>;
  getMealsWeek(userId: string, weekStart: ISODate): Promise<MealsWeek>; // the week's meals and basket (My meals)
  setWeekMealPlan(userId: string, input: WeekMealPlanInput): Promise<WeekMealPlanResult>; // checked, sized, saved; returns the cart
  proposeChanges(userId: string, changes: ProposedChange[]): Promise<ChangeResult[]>;
  getShoppingList(userId: string, weekStart: ISODate): Promise<ShoppingList>;
  logSteps(userId: string, date: ISODate, steps: number): Promise<void>;
  logWeight(userId: string, date: ISODate, kg: number): Promise<void>;
  addContextNote(userId: string, text: string, source: 'chat' | 'mcp'): Promise<void>;
  getProgress(userId: string, from: ISODate, to: ISODate): Promise<Progress>; // My data: KPIs, journey, daily series, decisions
}
// Tracking (plan's own routes, zod in packages/contracts/src/plan.ts): logSetInput, finishWorkoutInput, skipWorkoutInput,
// markMealInput, progressQuery; WorkoutDetail, WorkoutResult (what changes next time), TrainingWeek, Progress.
// My trainings: TrainingWeek has all 7 days (rest: true on a rest day, type gym | no_excuse | null). GET
// /api/plan/workouts/day/:date?type=gym|no_excuse (workoutDayQuery): id null = a future day's preview (not saved yet);
// WorkoutDetail adds rounds, feltEasy, and per exercise workS, cue, videoUrl, lastTime. TodayPlan.workout.id can be null.
// My meals: GET /api/plan/meals?week= (MealsWeek: this week is filled on first open, another week stays empty until
// planned), GET /api/plan/meals/:date/:slot (MealDetail: grams, nutrition, allergens, swaps, stars), POST
// /api/plan/week/clear { week } (a week not started). ShoppingList.people: portions bought of each meal (household).
// My data: GET /api/plan/progress?from=&to= (Progress: KPIs, journey, daily series, decisions; plus now = the open
// phase with its week and weight change, path = the phases planned for the goal, fatigue = today's self-check and the
// distinct signals of the last 7 days), GET /api/plan/progress/export (CSV), POST /api/plan/fatigue { date, signals }
// (FATIGUE_SIGNALS), POST /api/plan/phase/goal { reached } (fat loss / reset: "I like my body now"; lean bulk: "that's
// enough fat"; the next night moves on; 400 in a phase that ends on the scale).
// MCP tools (apps/mcp/src/tools, owned by plan): get_today_plan, get_workout, get_meal, get_week_meal_plan, get_meal_brief,
// get_shopping_list, log_steps, log_weight, mark_meal, skip_workout, get_progress, get_week_review, list_recipes, set_week_meal_plan,
// propose_changes (proposeChangesInput: swap_exercise | set_reps | portion_shift | kcal_target, each checked by the engine) and
// add_context_note (POST /api/plan/notes { text }, addNoteInput). An empty API answer (a rest day has no workout) reads as null.
// Ask the coach (Claude API, server side only; `CoachLlm` in apps/api/src/plan/coach-llm.ts is the only file that calls it):
// GET /api/plan/coach?thread=workout|meal&ref= (CoachHistory: the saved conversation, messages left today, available =
// a Claude key is set) and POST /api/plan/coach (coachAsk { thread, refId, message }) answering as Server-Sent Events,
// one `data: <CoachEvent JSON>` per event: text, note (what it saved for the plan), changes (the engine's answer to a
// proposal, applied or refused with the reason), done { left }, error { code: unavailable | busy | failed }. refId is
// "YYYY-MM-DD:gym" or ":no_excuse" for a workout, "YYYY-MM-DD:breakfast|lunch|dinner" for a meal. Errors before the stream
// opens are plain HTTP: 404 (no such workout or meal), 429 (daily limit: COACH_DAILY_LIMIT, default 30), 409 (an answer is
// still running). The chat may only save notes (COACH_NOTE_TYPES; an injury with an area also fits the next workouts) and
// propose swap_exercise / set_reps through the engine; calories and portions are never changed by chat.
// Onboarding: onboardingInput (the 17 questions; new fields have defaults, so older callers still work), OnboardingResult
// (POST /api/plan/onboarding), PlanStatus (GET /api/plan/status). showNumbers: false after an eating-disorder answer,
// in OnboardingResult, Progress, MealBrief and PlanStatus: never show that user a calorie, macro or weight number.
// NestJS injection token: ENGINE_PORT. Plan binds PlanEngine to it in PlanModule.

// ---------- plan → crew: activity events ----------
export type ActivityKind = 'workout_done' | 'workout_missed' | 'meals_on_target' | 'meals_off_target' | 'steps_target_hit' | 'phase_changed' | 'week_plan_ready';
export interface ActivityEvent {
  id: string;
  userId: string;
  at: string;              // ISO datetime
  kind: ActivityKind;
  label: string;           // ready to show: "finished Lower 2", never a weight or a calorie number
  isMiss: boolean;         // misses are only shared if the user opted in (crew checks the pref)
  ref?: { workoutId?: string; recipeId?: string };
}
// Published on the NestJS EventEmitter as 'activity.created'. Crew subscribes, turns it into a feed item and/or a notification.

// ---------- plan → crew: adherence (Today board, week ranking) ----------
// How someone is doing: done vs planned, never a weight or a calorie number. Crew applies the sharing rule.
export interface DayAdherence {
  userId: string;
  workout: { name: string; done: boolean } | null; // null = rest day
  steps: number; stepsTarget: number;              // steps 0 when not logged
  mealsFollowed: number; mealsPlanned: number;
  streakDays: number;                              // perfect days in a row (steps, every meal, the workout or a rest day)
}
export interface WeekAdherence {
  userId: string;
  workoutsDone: number; workoutsPlanned: number;   // this week up to the day asked
  stepDaysHit: number; stepDaysPlanned: number;
  mealsFollowed: number; mealsPlanned: number;
}
export interface AdherencePort {
  getDay(userIds: string[], date: ISODate): Promise<DayAdherence[]>;          // users without a plan are left out
  getWeek(userIds: string[], weekStart: ISODate): Promise<WeekAdherence[]>;   // weekStart: the Monday
}
// NestJS injection token: ADHERENCE_PORT. Plan binds PlanAdherence to it in PlanModule and exports it.

// ---------- every pillar → platform: GDPR ----------
export interface UserDataProvider {
  pillar: 'plan' | 'crew' | 'platform';
  exportUserData(userId: string): Promise<Record<string, unknown>>;
  deleteUserData(userId: string): Promise<void>;
}
// Each pillar lists its class in its module's providers (Nest has no multi providers): platform's GDPR module finds every
// provider with this shape (DiscoveryService) and calls them in pillar order. A pillar without one is read by a fallback
// and deleted with the user row (cascade), so files it keeps on disk need their own provider.

// ---------- web: pluggable pieces (in apps/web/src/app/registry.ts, they need React) ----------
export interface SettingsSection { id: string; title: string; order: number; element: React.ComponentType }
// plan: "Your plan" (weight, meals per day, budget, what the coach remembers); platform: "Your data" (export, delete).
export interface FeatureRoute { path: string; element: React.ComponentType; tab?: { label: string; order: number }; public?: boolean; bare?: boolean /* full screen, no header/tabs/footer */ }
export type FeatureRoutes = FeatureRoute[];
// Each pillar exports its list from apps/web/src/features/<pillar>/routes.tsx; apps/web/src/app/routes.tsx joins them.
```

## Sample data for stubs

Use the data already in the prototype (`docs/prototype/index.html`): the profile `P`, recipes `R`, ingredients `ING`, the week `PLAN`, friends `FR`, feed `FEED`, notifications `NOTIF`. Copy what you need into a `__fixtures__/` folder **inside your own paths**.
