// Owned by claude (Goal 4). What each Quest Kit card receives as structuredContent. Shared by the server (src/apps) and
// the view (views/): every number in here comes from the Stepzero API, never from the card.
import type { MealDetail, MealSlot, ShoppingList, WeekReview, WorkoutDetail, WorkoutResult } from '@stepzero/contracts';

export type WorldId = 'preprep' | 'grind' | 'reverse' | 'stepzero' | 'leanbulk' | 'reset' | 'disney';
export interface PhaseMark { world: WorldId; name: string; state: 'past' | 'current' | 'upcoming' }
export type QuestKind = 'weight' | 'steps' | MealSlot | 'training';
export interface Quest {
  kind: QuestKind; title: string; text: string;
  /** Logged, cooked, done or rest day. */
  done: boolean;
  state: 'Done' | 'Rest day' | 'Not logged' | 'Not cooked' | 'Skipped';
}

export interface QuestsCard {
  card: 'quests';
  /** The user's day, as the API sees it (the same source as the website). */
  date: string;
  /** false before onboarding: there is no plan to show. */
  onboarded: boolean;
  /** Where onboarding and the website live, for the one link the card may open. */
  site: string;
  world: { id: WorldId; name: string; week: number } | null;
  strip: PhaseMark[];
  quests: Quest[];
  done: number; of: number;
  /** false: never a weight or a calorie number, in the card or in the text Claude reads (eating-disorder answer at onboarding). */
  showNumbers: boolean;
  /** kcal is null when user must not see calorie numbers. note: the engine's reason when it decided something today
   * (a plain sentence instead when the reason would show a number the user must not see). */
  plan: { kcal: number | null; steps: number; session: string; note: string | null } | null;
}

export interface TrainingCard {
  card: 'training';
  date: string; today: string;
  /** No session planned that day (an optional no-excuse session can still be opened). */
  rest: boolean;
  workout: WorkoutDetail | null;
  /** Set once the workout was finished from this card: what changes next time. */
  result?: WorkoutResult;
}

export interface MealsCard {
  card: 'meals';
  date: string; today: string; showNumbers: boolean;
  meals: { slot: MealSlot; name: string; subtitle: string; minutes: number; kcal: number; proteinG: number; eaten: boolean | null }[];
}
export interface RecipeCard { card: 'recipe'; today: string; meal: MealDetail }

export interface CrewDay {
  workout: { name: string; done: boolean } | null;
  steps: number | null; stepsTarget: number | null; stepsHit: boolean;
  meals: { followed: number; planned: number } | null;
  streakDays: number;
}
export interface CrewItem {
  id: string; kind: 'post' | 'event'; author: string; you: boolean; at: string; text: string;
  /** Events only: done, missed target, or information (a new phase, a plan ready). */
  ev?: 'done' | 'miss' | 'info';
  attachment?: string;
  cheers: number; cheered: boolean; canCheer: boolean;
}
export interface CrewDraft { groupId: string; groupName: string; text: string; token: string; expiresAt: string }
export interface CrewCard {
  card: 'crew';
  site: string;
  groups: { id: string; name: string }[];
  group: { id: string; name: string } | null;
  date: string; weekStart: string; youShare: boolean;
  /** id: the member's user id, to match a ranking row to its member (two users can share a first name). */
  members: { id: string; name: string; you: boolean; shares: boolean; day: CrewDay | null }[];
  ranking: { id: string; name: string; you: boolean; score: number; rank: number }[];
  activity: CrewItem[];
  /** A post waiting for the user's "Publish": nothing was sent yet. */
  draft?: CrewDraft;
  /** The post that was just published. */
  published?: { groupName: string; text: string };
}

export type Aisle = 'produce' | 'meat-fish' | 'dairy-eggs' | 'dry-goods' | 'frozen' | 'spices-oils';
export interface GroceriesCard {
  card: 'groceries';
  /** false: no meals planned that week, so there is nothing to buy yet. */
  planned: boolean;
  list: Omit<ShoppingList, 'items'> & { items: (ShoppingList['items'][number] & { aisle: Aisle })[] };
}

export interface ProgressCard {
  card: 'progress';
  /** false before onboarding: no progress to show. */
  onboarded: boolean;
  site: string;
  /** from: the start of the range, never before the plan began (a new account has no month behind it). */
  today: string; from: string; to: string;
  /** false: never show a weight or a calorie number (  eating-disorder answer at onboarding). */
  showNumbers: boolean;
  world: { id: WorldId; name: string; week: number; since: string } | null;
  strip: PhaseMark[];
  /** Whether this morning weigh-in is logged */
  loggedToday: boolean;
  /** null when showNumbers is false. line: the 7-day averages of the range, oldest first. */
  weight: { latestKg: number | null; avg7Kg: number | null; trendKgPerWeek: number | null; sinceStartKg: number | null; line: { date: string; kg: number }[] } | null;
  steps: { thisWeek: number; weeklyTarget: number; perRemainingDay: number };
  workouts: { done: number; missed: number };
  /** engine's newest decision. reason null when it would show a number the user must not see.
   * applied: false when it checked and changed nothing ("waiting 72 h"). */
  decision: { at: string; applied: boolean; reason: string | null } | null;
}

export interface ReviewCard {
  card: 'review';
  today: string; weekStart: string;
  /** The week that contains today: there is no next week to open. */
  current: boolean;
  showNumbers: boolean;
  /** The API's review. weight.trendKgPerWeek is null when showNumbers is false. */
  review: Omit<WeekReview, 'weight'> & { weight: { trendKgPerWeek: number | null; onPace: boolean } };
}

export interface PlannedDinner { slot: MealSlot; name: string; subtitle: string; minutes: number; kcal: number | null; proteinG: number | null; eaten: boolean | null }
export interface WeekPlanCard {
  card: 'weekplan';
  today: string; weekStart: string;
  /** The week that contains today */
  current: boolean;
  /** false: no meals planned that week  */
  planned: boolean;
  /** false: no calori or protein number (kcal and proteinG are null). */
  showNumbers: boolean;
  /** Monday first, one per day: that day's dinner (or its last meal when it has no dinner), null when nothing is planned*/
  days: { date: string; dinner: PlannedDinner | null }[];
  basket: { totalEur: number; budgetEur: number; recipes: number; ingredients: number } | null;
}

export type KitCard = QuestsCard | TrainingCard | MealsCard | RecipeCard | CrewCard | GroceriesCard | ProgressCard | ReviewCard | WeekPlanCard;
