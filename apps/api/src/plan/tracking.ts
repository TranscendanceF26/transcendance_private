// Owned by plan. What really happened: sets logged, workouts finished or skipped, meals eaten or skipped. It feeds the
// engine (progression reads the sets, weekly calories read the meals eaten) and crew's feed (ActivityEvents).
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { LogSetInput, TrainingWeek, WorkoutDetail, WorkoutResult } from '@stepzero/contracts';
import { nextInterval, nextSession } from '@stepzero/engine';
import { PrismaService } from '../platform/prisma.service';
import { Activity } from './activity';
import { addDays, iso, mondayOf, toDate, today, weekDays } from './dates';
import { dayKcal } from './meal-kcal';
import { PlanEngine, WORKOUT_INCLUDE, defaultType, isLower, templateFor, toDraft, type WorkoutDraft } from './plan-engine';

const n = (x: unknown) => (x === null || x === undefined ? null : Number(x));
type Slot = 'breakfast' | 'lunch' | 'dinner';

@Injectable()
export class PlanTracking {
  constructor(private readonly db: PrismaService, private readonly engine: PlanEngine, private readonly activity: Activity) {}

  // ---------- workouts ----------

  /** The training week for My trainings, Monday to Sunday. Workouts are created when opened, so their loads use the latest results. */
  async trainingWeek(userId: string, weekStart: string): Promise<TrainingWeek> {
    const p = await this.engine.profile(userId);
    const monday = mondayOf(weekStart);
    const [existing, templates] = await Promise.all([
      this.db.workout.findMany({ where: { userId, date: { gte: toDate(monday), lte: toDate(addDays(monday, 6)) } } }),
      this.db.workoutTemplate.findMany({ select: { id: true, name: true } }),
    ]);
    const days = weekDays(monday).map((date) => {
      const def = defaultType(p, date), ws = existing.filter((x) => iso(x.date) === date);
      // The session that counts: the one done, else the program's, else an optional one already opened.
      const w = ws.find((x) => x.status === 'done') ?? ws.find((x) => x.type === def) ?? ws.find((x) => x.status === 'missed') ?? ws[0];
      const tpl = def && templateFor(p, date, def);
      return {
        date, rest: def === null, type: w?.type ?? def, workoutId: w?.id ?? null, status: w?.status ?? 'planned',
        name: w?.name ?? (tpl ? templates.find((t) => t.id === tpl)?.name : null) ?? 'Rest',
      };
    });
    return { weekStart: monday, days };
  }

  /** The workout of a day (by default the program's type), created with its progression the first time. null on a rest day. */
  async workoutOn(userId: string, date: string, type?: 'gym' | 'no_excuse'): Promise<WorkoutDetail | null> {
    const p = await this.engine.profile(userId);
    const w = await this.engine.workoutFor(userId, date, p, type);
    return w && this.toDetail(userId, w);
  }

  async detail(userId: string, workoutId: string): Promise<WorkoutDetail> {
    const w = await this.db.workout.findFirst({ where: { id: workoutId, userId }, include: WORKOUT_INCLUDE });
    if (!w) throw new NotFoundException('No such workout.');
    return this.toDetail(userId, toDraft(w));
  }

  /** Adds what was logged and the last time each exercise was done. */
  private async toDetail(userId: string, w: WorkoutDraft): Promise<WorkoutDetail> {
    const before = await this.db.setLog.findMany({
      where: { exerciseId: { in: w.exercises.map((e) => e.exerciseId) }, workout: { userId, date: { lt: toDate(w.date) } } },
      include: { workout: { select: { date: true } } }, orderBy: [{ workout: { date: 'desc' } }, { setNo: 'asc' }], take: 300,
    });
    const lastTime = (exerciseId: string) => {
      const mine = before.filter((s) => s.exerciseId === exerciseId), date = mine[0] && iso(mine[0].workout.date);
      return date ? { date, sets: mine.filter((s) => iso(s.workout.date) === date).map((s) => ({ reps: s.repsDone, loadKg: n(s.loadDone) })) } : null;
    };
    return {
      id: w.id, date: w.date, type: w.type, name: w.name, status: w.status, note: w.note, rounds: w.rounds, feltEasy: w.feltEasy,
      exercises: w.exercises.map((e) => ({
        exerciseId: e.exerciseId, name: e.exercise.name, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, loadKg: e.loadKg, restS: e.restS, rir: e.rir,
        workS: e.workS, muscle: e.exercise.muscle, cue: e.exercise.cue, videoUrl: e.exercise.videoUrl,
        logged: w.sets.filter((s) => s.exerciseId === e.exerciseId).map((s) => ({ setNo: s.setNo, repsDone: s.repsDone, loadKg: s.loadKg, rir: s.rir })),
        lastTime: lastTime(e.exerciseId),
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
    if (w.type === 'gym' && !w.sets.length) throw new BadRequestException('Log at least one set, or skip the workout.');
    if (iso(w.date) > today()) throw new BadRequestException("This workout is in the future: do it on the day.");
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
    await this.db.workout.update({ where: { id: w.id }, data: { status: 'done', ...(w.type === 'no_excuse' ? { feltEasy: opts.easy ?? false } : {}), ...(opts.note ? { note: opts.note } : {}) } });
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

  /**
   * Nightly: past workouts still open are closed. Sets logged → done. Nothing logged → missed (no progression), once per
   * training day; a session that was only opened (the other option of a day already done or skipped, or an optional
   * rest-day session) is removed instead.
   */
  async closePastWorkouts(date = today()) {
    const open = await this.db.workout.findMany({ where: { status: 'planned', date: { lt: toDate(date) } }, include: { _count: { select: { sets: true } } } });
    const profiles = new Map((await this.db.profile.findMany({ where: { userId: { in: [...new Set(open.map((w) => w.userId))] } } })).map((p) => [p.userId, p]));
    const missedDay = new Set<string>();
    for (const w of open.sort((a, b) => a.type.localeCompare(b.type))) {
      const day = iso(w.date), key = `${w.userId} ${day}`, p = profiles.get(w.userId);
      if (w._count.sets > 0) {
        await this.db.workout.update({ where: { id: w.id }, data: { status: 'done' } });
        this.activity.emit(w.userId, 'workout_done', `finished ${w.name}`, { ref: { workoutId: w.id } });
        continue;
      }
      const settled = await this.db.workout.count({ where: { userId: w.userId, date: w.date, id: { not: w.id }, OR: [{ status: { not: 'planned' } }, { sets: { some: {} } }] } });
      const def = p ? defaultType(p, day) : w.type;
      if (settled || missedDay.has(key) || def === null || (def !== w.type && open.some((x) => x.userId === w.userId && iso(x.date) === day && x.type === def))) {
        await this.db.workout.delete({ where: { id: w.id } });
        continue;
      }
      missedDay.add(key);
      await this.db.workout.update({ where: { id: w.id }, data: { status: 'missed' } });
      // Only last night's: an old day opened later is closed quietly, not news for friends.
      if (day >= addDays(date, -1)) this.activity.emit(w.userId, 'workout_missed', `missed ${w.name}`, { isMiss: true, ref: { workoutId: w.id } });
    }
    return open.length;
  }

  // ---------- meals ----------

  /**
   * Marks a meal eaten or skipped (with why). The day's calories eaten = the meals marked eaten (the weekly calorie
   * total reads it). Once every meal of the day is marked, crew gets "followed all 3 meals" or "followed 1 of 3 meals".
   */
  async markMeal(userId: string, date: string, slot: Slot, eaten: boolean, reason?: string, kcalInstead?: number) {
    if (date > today()) throw new BadRequestException("That day hasn't come yet.");
    const meal = await this.db.meal.findUnique({ where: { userId_date_slot: { userId, date: toDate(date), slot } } });
    if (!meal) throw new NotFoundException(`No ${slot} planned on ${date}.`);
    const before = await this.db.meal.findMany({ where: { userId, date: toDate(date) } });
    const wasComplete = before.every((m) => m.eaten !== null);
    const instead = eaten ? null : (kcalInstead ?? null);
    await this.db.meal.update({ where: { id: meal.id }, data: { eaten, note: eaten ? null : (reason ?? null), kcalInstead: instead } });
    const day = before.map((m) => (m.id === meal.id ? { ...m, eaten, kcalInstead: instead } : m));
    const kcal = dayKcal(day);
    await this.db.dailyLog.upsert({ where: { userId_date: { userId, date: toDate(date) } }, update: { kcal }, create: { userId, date: toDate(date), kcal } });
    if (!wasComplete && day.every((m) => m.eaten !== null)) {
      const k = day.filter((m) => m.eaten).length;
      if (k === day.length) this.activity.emit(userId, 'meals_on_target', `followed all ${k} meals`);
      else this.activity.emit(userId, 'meals_off_target', `followed ${k} of ${day.length} meals`, { isMiss: true });
    }
    return { ok: true, mealsMarked: day.filter((m) => m.eaten !== null).length, mealsPlanned: day.length, kcalEaten: kcal };
  }
}
