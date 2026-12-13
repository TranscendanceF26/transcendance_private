// Owned by plan. ADHERENCE_PORT: how each friend is doing, for crew's Today board and week ranking. Only what was done
// against what was planned (workouts, steps, meals): never a weight or a calorie number. The rules are pure functions
// (tested in adherence.test.ts); PlanAdherence only reads the rows.
import { Injectable } from '@nestjs/common';
import type { AdherencePort, DayAdherence, ISODate, WeekAdherence } from '@stepzero/contracts';
import { PrismaService } from '../platform/prisma.service';
import { addDays, iso, toDate, today } from './dates';
import { defaultType, templateFor, type DayProgram, type WorkoutType } from './plan-engine';

/** How far back a streak is counted. */
export const STREAK_MAX = 60;

/** What one user did on one day, as read from the plan's tables. */
export interface DayFacts {
  workout: { name: string; done: boolean } | null;
  steps: number;
  mealsFollowed: number;
  mealsPlanned: number;
}

/** Every planned meal eaten, the workout done (a rest day counts) and the step target reached. */
export const perfect = (d: DayFacts, stepsTarget: number) =>
  d.steps >= stepsTarget && d.mealsFollowed >= d.mealsPlanned && (d.workout === null || d.workout.done);

/**
 * Perfect days in a row, ending on `date`. The day itself only counts once it is perfect: a day still in progress
 * does not break the streak, it just doesn't add to it yet. `facts(d)` gives each earlier day.
 */
export function streak(date: ISODate, stepsTarget: number, facts: (d: ISODate) => DayFacts, max = STREAK_MAX): number {
  let n = perfect(facts(date), stepsTarget) ? 1 : 0;
  for (let i = 1; i < max; i++) {
    if (!perfect(facts(addDays(date, -i)), stepsTarget)) break;
    n++;
  }
  return n;
}

/** A week up to `until` (included): what was planned and what was done. */
export function weekOf(days: DayFacts[], stepsTarget: number): Omit<WeekAdherence, 'userId'> {
  const w = days.filter((d) => d.workout);
  return {
    workoutsDone: w.filter((d) => d.workout!.done).length,
    workoutsPlanned: w.length,
    stepDaysHit: days.filter((d) => d.steps >= stepsTarget).length,
    stepDaysPlanned: days.length,
    mealsFollowed: days.reduce((s, d) => s + d.mealsFollowed, 0),
    mealsPlanned: days.reduce((s, d) => s + d.mealsPlanned, 0),
  };
}

const EMPTY: DayFacts = { workout: null, steps: 0, mealsFollowed: 0, mealsPlanned: 0 };

/** One user's plan, as the adherence reads it. */
interface Plan { stepsTarget: number; program: DayProgram }
interface WorkoutRow { type: WorkoutType; name: string; status: string }

/**
 * The day's workout: planned when the program trains that day (else a rest day, null). Done when the day's session or its
 * no-excuse version was finished (the no-equipment session counts the same). Its name: the session saved for the day,
 * else the program's template.
 */
export function workoutOf(program: DayProgram, date: ISODate, rows: WorkoutRow[], templateName: (id: string) => string | undefined): DayFacts['workout'] {
  const type = defaultType(program, date);
  if (!type) return null;
  const done = rows.find((w) => w.status === 'done');
  const mine = done ?? rows.find((w) => w.type === type);
  const tpl = templateFor(program, date, type);
  return { name: mine?.name ?? (tpl && templateName(tpl)) ?? 'Training', done: !!done };
}

@Injectable()
export class PlanAdherence implements AdherencePort {
  constructor(private readonly db: PrismaService) {}

  async getDay(userIds: string[], date: ISODate): Promise<DayAdherence[]> {
    const { plans, facts } = await this.read(userIds, addDays(date, -(STREAK_MAX - 1)), date);
    return [...plans].map(([userId, { stepsTarget }]) => {
      const f = (d: ISODate) => facts(userId, d);
      return { userId, ...f(date), stepsTarget, streakDays: streak(date, stepsTarget, f) };
    });
  }

  async getWeek(userIds: string[], weekStart: ISODate): Promise<WeekAdherence[]> {
    const sunday = addDays(weekStart, 6), now = today();
    const until = sunday < now ? sunday : now;
    if (until < weekStart) return []; // a week that has not started
    const { plans, facts } = await this.read(userIds, weekStart, until);
    const days: ISODate[] = [];
    for (let d = weekStart; d <= until; d = addDays(d, 1)) days.push(d);
    return [...plans].map(([userId, { stepsTarget }]) => ({ userId, ...weekOf(days.map((d) => facts(userId, d)), stepsTarget) }));
  }

  /** The plan of each user who has one, and what they did each day from `from` to `to`. */
  private async read(userIds: string[], from: ISODate, to: ISODate) {
    const ids = [...new Set(userIds)];
    const range = { gte: toDate(from), lte: toDate(to) };
    const [profiles, logs, meals, workouts, templates] = await Promise.all([
      this.db.profile.findMany({ where: { userId: { in: ids } }, select: { userId: true, stepCap: true, trainingDays: true, place: true, pain: true, priorities: true, sessionMin: true } }),
      this.db.dailyLog.findMany({ where: { userId: { in: ids }, date: range }, select: { userId: true, date: true, steps: true } }),
      this.db.meal.findMany({ where: { userId: { in: ids }, date: range }, select: { userId: true, date: true, eaten: true } }),
      this.db.workout.findMany({ where: { userId: { in: ids }, date: range }, select: { userId: true, date: true, type: true, name: true, status: true } }),
      this.db.workoutTemplate.findMany({ select: { id: true, name: true } }),
    ]);
    const key = (userId: string, date: Date | string) => `${userId}|${typeof date === 'string' ? date : iso(date)}`;
    const steps = new Map(logs.map((l) => [key(l.userId, l.date), l.steps ?? 0]));
    const mealsOf = new Map<string, { followed: number; planned: number }>();
    for (const m of meals) {
      const k = key(m.userId, m.date), c = mealsOf.get(k) ?? { followed: 0, planned: 0 };
      c.planned++;
      if (m.eaten === true) c.followed++;
      mealsOf.set(k, c);
    }
    const rowsOf = new Map<string, WorkoutRow[]>();
    for (const w of workouts) {
      const k = key(w.userId, w.date);
      rowsOf.set(k, [...(rowsOf.get(k) ?? []), w]);
    }
    const names = new Map(templates.map((t) => [t.id, t.name]));
    const plans = new Map<string, Plan>(profiles.map((p) => [p.userId, { stepsTarget: p.stepCap, program: p }]));
    const facts = (userId: string, date: ISODate): DayFacts => {
      const plan = plans.get(userId);
      if (!plan) return EMPTY;
      const k = key(userId, date), m = mealsOf.get(k);
      return {
        workout: workoutOf(plan.program, date, rowsOf.get(k) ?? [], (id) => names.get(id)),
        steps: steps.get(k) ?? 0,
        mealsFollowed: m?.followed ?? 0,
        mealsPlanned: m?.planned ?? 0,
      };
    };
    return { plans, facts };
  }
}
