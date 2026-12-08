// Owned by plan. What really happened: sets logged, workouts finished or skipped, meals eaten or skipped. It feeds the
// engine (progression reads the sets, weekly calories read the meals eaten) and crew's feed (ActivityEvents).
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { LogSetInput, TrainingWeek, WorkoutDetail, WorkoutResult } from '@stepzero/contracts';
import { nextInterval, nextSession } from '@stepzero/engine';
import { PrismaService } from '../platform/prisma.service';
import { Activity } from './activity';
import { addDays, iso, mondayOf, toDate, today, weekDays } from './dates';
import { GYM_ORDER, PlanEngine, isLower } from './plan-engine';

const n = (x: unknown) => (x === null || x === undefined ? null : Number(x));
type Slot = 'breakfast' | 'lunch' | 'dinner';

@Injectable()
export class PlanTracking {
  constructor(private readonly db: PrismaService, private readonly engine: PlanEngine, private readonly activity: Activity) {}

  // ---------- workouts ----------

  /** The training week for My trainings. Workouts are created when opened, so their loads use the latest results. */
  async trainingWeek(userId: string, weekStart: string): Promise<TrainingWeek> {
    const p = await this.engine.profile(userId);
    const monday = mondayOf(weekStart);
    const [existing, templates] = await Promise.all([
      this.db.workout.findMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } } }),
      this.db.workoutTemplate.findMany({ where: { id: { in: GYM_ORDER } }, select: { id: true, name: true } }),
    ]);
    const days = [...p.trainingDays].sort((a, b) => a - b).map((wd) => {
      const date = weekDays(monday)[wd]!, w = existing.find((x) => iso(x.date) === date);
      const k = p.trainingDays.indexOf(wd);
      return { date, name: w?.name ?? templates.find((t) => t.id === GYM_ORDER[k % GYM_ORDER.length])?.name ?? 'Workout', workoutId: w?.id ?? null, status: w?.status ?? 'planned' };
    });
    return { weekStart: monday, days };
  }

  /** The workout of a day, created with its progression the first time. null on a rest day. */
  async workoutOn(userId: string, date: string): Promise<WorkoutDetail | null> {
    const p = await this.engine.profile(userId);
    const w = await this.engine.workoutFor(userId, date, p.trainingDays);
    return w ? this.detail(userId, w.id) : null;
  }

  async detail(userId: string, workoutId: string): Promise<WorkoutDetail> {
    const w = await this.db.workout.findFirst({
      where: { id: workoutId, userId },
      include: { exercises: { include: { exercise: true }, orderBy: { order: 'asc' } }, sets: { orderBy: { setNo: 'asc' } } },
    });
    if (!w) throw new NotFoundException('No such workout.');
    return {
      id: w.id, date: iso(w.date), type: w.type, name: w.name, status: w.status, note: w.note,
      exercises: w.exercises.map((e) => ({
        exerciseId: e.exerciseId, name: e.exercise.name, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, loadKg: n(e.loadKg), restS: e.restS, rir: e.rir,
        logged: w.sets.filter((s) => s.exerciseId === e.exerciseId).map((s) => ({ setNo: s.setNo, repsDone: s.repsDone, loadKg: n(s.loadDone), rir: s.rir })),
      })),
    };
  }

  /** Logs (or corrects) one set. */
  async logSet(userId: string, workoutId: string, s: LogSetInput): Promise<WorkoutDetail> {
    const w = await this.db.workout.findFirst({ where: { id: workoutId, userId }, include: { exercises: true } });
    if (!w) throw new NotFoundException('No such workout.');
    if (w.status === 'missed') throw new BadRequestException('This workout was skipped.');
    if (iso(w.date) > today()) throw new BadRequestException("This workout is in the future: log it on the day.");
    const ex = w.exercises.find((e) => e.exerciseId === s.exerciseId);
    if (!ex) throw new BadRequestException(`${s.exerciseId} isn't in this workout.`);
    if (s.setNo > ex.sets + 2) throw new BadRequestException(`This exercise has ${ex.sets} sets.`);
    const data = { repsTarget: ex.repsMin, loadTarget: ex.loadKg, repsDone: s.repsDone, loadDone: s.loadKg, rir: s.rir ?? null, done: true, doneAt: new Date() };
    await this.db.setLog.upsert({
      where: { workoutId_exerciseId_setNo: { workoutId, exerciseId: s.exerciseId, setNo: s.setNo } },
      update: data, create: { workoutId, exerciseId: s.exerciseId, setNo: s.setNo, ...data },
    });
    return this.detail(userId, workoutId);
  }

  /** Finishes a workout: what changes next time (double progression), and "finished Upper 1" in the crew feed. */
  async finish(userId: string, workoutId: string, opts: { note?: string; easy?: boolean }): Promise<WorkoutResult> {
    const w = await this.db.workout.findFirst({ where: { id: workoutId, userId }, include: { exercises: { include: { exercise: true }, orderBy: { order: 'asc' } }, sets: true } });
    if (!w) throw new NotFoundException('No such workout.');
    if (!w.sets.length) throw new BadRequestException('Log at least one set, or skip the workout.');
    const next = w.exercises.map((e) => {
      const sets = w.sets.filter((s) => s.exerciseId === e.exerciseId).map((s) => ({ reps: s.repsDone ?? 0, loadKg: n(s.loadDone) ?? 0, rir: s.rir, done: s.done }));
      if (w.type === 'no_excuse') {
        const i = nextInterval(e.workS ?? 30, opts.easy ?? false);
        return { exerciseId: e.exerciseId, name: e.exercise.name, loadKg: null, repsTarget: i.workS, change: (i.workS > (e.workS ?? 30) ? 'more_reps' : 'same_load') as 'more_reps' | 'same_load',
          reason: i.harderVariant ? 'Felt easy at the cap: harder variant next time.' : opts.easy ? 'Felt easy: +5 s of work next time.' : 'Same time next session.' };
      }
      const r = nextSession({ exerciseId: e.exerciseId, body: isLower(e.exercise.muscle) ? 'lower' : 'upper', sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, loadKg: n(e.loadKg) ?? 0 }, sets.length ? sets : null);
      return { exerciseId: e.exerciseId, name: e.exercise.name, loadKg: n(e.loadKg) === null ? null : r.loadKg, repsTarget: r.repsTarget, change: r.change, reason: r.reason };
    });
    await this.db.workout.update({ where: { id: w.id }, data: { status: 'done', ...(opts.note ? { note: opts.note } : {}) } });
    if (w.status !== 'done') this.activity.emit(userId, 'workout_done', `finished ${w.name}`, { ref: { workoutId: w.id } });
    return { workoutId: w.id, status: 'done', next };
  }

  /** Skips a workout, with the reason (the weekly review reads it). Shared with friends only if the user opted in (crew). */
  async skip(userId: string, workoutId: string, reason?: string) {
    const w = await this.db.workout.findFirst({ where: { id: workoutId, userId } });
    if (!w) throw new NotFoundException('No such workout.');
    if (w.status === 'done') throw new BadRequestException('This workout is already done.');
    await this.db.workout.update({ where: { id: w.id }, data: { status: 'missed', note: reason ?? null } });
    if (w.status !== 'missed') this.activity.emit(userId, 'workout_missed', `missed ${w.name}`, { isMiss: true, ref: { workoutId: w.id } });
    return { ok: true };
  }

  /** Nightly: past workouts still open are closed. Sets logged → done; nothing logged → missed (no progression). */
  async closePastWorkouts(date = today()) {
    const open = await this.db.workout.findMany({ where: { status: 'planned', date: { lt: toDate(date) } }, include: { _count: { select: { sets: true } } } });
    for (const w of open) {
      const done = w._count.sets > 0;
      await this.db.workout.update({ where: { id: w.id }, data: { status: done ? 'done' : 'missed' } });
      if (done) this.activity.emit(w.userId, 'workout_done', `finished ${w.name}`, { ref: { workoutId: w.id } });
      else this.activity.emit(w.userId, 'workout_missed', `missed ${w.name}`, { isMiss: true, ref: { workoutId: w.id } });
    }
    return open.length;
  }

  // ---------- meals ----------

  /**
   * Marks a meal eaten or skipped (with why). The day's calories eaten = the meals marked eaten (the weekly calorie
   * total reads it). Once every meal of the day is marked, crew gets "followed all 3 meals" or "followed 1 of 3 meals".
   */
  async markMeal(userId: string, date: string, slot: Slot, eaten: boolean, reason?: string) {
    if (date > today()) throw new BadRequestException("That day hasn't come yet.");
    const meal = await this.db.meal.findUnique({ where: { userId_date_slot: { userId, date: toDate(date), slot } } });
    if (!meal) throw new NotFoundException(`No ${slot} planned on ${date}.`);
    const before = await this.db.meal.findMany({ where: { userId, date: toDate(date) } });
    const wasComplete = before.every((m) => m.eaten !== null);
    await this.db.meal.update({ where: { id: meal.id }, data: { eaten, note: eaten ? null : (reason ?? null) } });
    const day = before.map((m) => (m.id === meal.id ? { ...m, eaten } : m));
    const kcal = day.filter((m) => m.eaten).reduce((s, m) => s + m.kcal, 0);
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { kcal }, create: { userId, date: toDate(date), kcal } });
    if (!wasComplete && day.every((m) => m.eaten !== null)) {
      const k = day.filter((m) => m.eaten).length;
      if (k === day.length) this.activity.emit(userId, 'meals_on_target', `followed all ${k} meals`);
      else this.activity.emit(userId, 'meals_off_target', `followed ${k} of ${day.length} meals`, { isMiss: true });
    }
    return { ok: true, mealsMarked: day.filter((m) => m.eaten !== null).length, mealsPlanned: day.length };
  }
}
