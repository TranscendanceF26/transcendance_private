// Owned by plan (Goal 1). The engine as other pillars see it, and the events it publishes.
import { z } from 'zod';

export type ISODate = string; // 'YYYY-MM-DD'
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD format');

export interface PlannedExercise { exerciseId: string; name: string; sets: number; repsMin: number; repsMax: number; loadKg: number | null; restS: number; rir: number }
export interface PlannedMeal { slot: 'breakfast' | 'lunch' | 'dinner'; recipeId: string; name: string; kcal: number; proteinG: number; ingredients: { ingredientId: string; name: string; grams: number }[] }

export interface TodayPlan {
  date: ISODate;
  targets: { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number; steps: number };
  workout: { id: string; type: 'gym' | 'no_excuse'; name: string; exercises: PlannedExercise[] } | null;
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
export interface RecipeSummary { id: string; name: string; minutes: number; costPerPortionEur: number; hasPhoto: boolean }

export const weekMealPlanInput = z.object({
  weekStart: isoDate,
  dinners: z.array(z.string()).length(7),
  lunchRule: z.enum(['yesterday_dinner', 'same_as_dinner', 'explicit']),
  lunches: z.array(z.string()).length(7).optional(),
});
export type WeekMealPlanInput = z.infer<typeof weekMealPlanInput>;
export interface WeekMealPlanResult { saved: boolean; dailyKcal: number; dailyProteinG: number; basketEur: number; refused?: string }

export type ProposedChange =
  | { kind: 'swap_exercise'; date: ISODate; from: string; to: string; reason: string }
  | { kind: 'set_reps'; exerciseId: string; sets: number; repsMin: number; repsMax: number; loadKg: number | null }
  | { kind: 'portion_shift'; slot: string; moreG: Record<string, number>; lessG: Record<string, number> }
  | { kind: 'kcal_target'; kcal: number; reason: string };
/** `reason` explains a refusal, e.g. "under your safe minimum (1,770 kcal)". */
export interface ChangeResult { change: ProposedChange; applied: boolean; reason: string }

export interface ShoppingList { weekStart: ISODate; budgetEur: number; store: string | null; items: { name: string; grams: number; packs: number; packG: number; estEur: number }[]; totalEur: number }

export const logStepsInput = z.object({ date: isoDate, steps: z.number().int().min(0).max(100_000) });
export const logWeightInput = z.object({ date: isoDate, kg: z.number().min(30).max(300) });

export interface EnginePort {
  getTodayPlan(userId: string, date: ISODate): Promise<TodayPlan>;
  getWeekReview(userId: string, weekStart: ISODate): Promise<WeekReview>;
  listRecipes(filter: RecipeFilter): Promise<RecipeSummary[]>;
  setWeekMealPlan(userId: string, input: WeekMealPlanInput): Promise<WeekMealPlanResult>;
  proposeChanges(userId: string, changes: ProposedChange[]): Promise<ChangeResult[]>;
  getShoppingList(userId: string, weekStart: ISODate): Promise<ShoppingList>;
  logSteps(userId: string, date: ISODate, steps: number): Promise<void>;
  logWeight(userId: string, date: ISODate, kg: number): Promise<void>;
  addContextNote(userId: string, text: string, source: 'chat' | 'mcp'): Promise<void>;
}
/** NestJS injection token. Plan binds the real engine; platform binds FakeEngine until then. */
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
