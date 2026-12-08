// Owned by plan. What really happened: sets, workouts done or missed, meals eaten or skipped, My data, the events crew
// receives, and GDPR. Against a real Postgres (migrated and seeded): `pnpm test:db`. Runs as a fresh user, deleted at the end.
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ACTIVITY_CREATED, onboardingInput, type ActivityEvent } from '@stepzero/contracts';
import { PrismaService } from '../src/platform/prisma.service';
import { Activity } from '../src/plan/activity';
import { addDays, today } from '../src/plan/dates';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { PlanEngine } from '../src/plan/plan-engine';
import { PlanUserData } from '../src/plan/plan-user-data';
import { progressCsv, progressRange } from '../src/plan/progress';
import { ShopProducts } from '../src/plan/shop-products';
import { PlanTracking } from '../src/plan/tracking';

const db = new PrismaService();
const bus = new EventEmitter2();
const events: ActivityEvent[] = [];
bus.on(ACTIVITY_CREATED, (e: ActivityEvent) => events.push(e));
const activity = new Activity(bus);
const engine = new PlanEngine(db, new ShopProducts(db, { facts: async () => null } as unknown as OpenFoodFacts), activity);
const tracking = new PlanTracking(db, engine, activity);
const userId = randomUUID();
const day = today();
const last = (kind: string) => [...events].reverse().find((e) => e.userId === userId && e.kind === kind);

beforeAll(async () => {
  await db.user.create({ data: { id: userId, email: `test-${userId}@stepzero.local`, displayName: 'Test' } });
  await engine.onboard(userId, onboardingInput.parse({
    sex: 'm', birthYear: 1994, heightCm: 178, weightKg: 80, job: 'desk', goal: 'muscle', usualSteps: 9000, diet: 'omnivore',
    allergens: [], dislikes: [], maxMinutes: 45, mealsPerDay: 2, weeklyBudgetEur: 120, store: null, trainingDays: [0, 1, 2, 3, 4, 5, 6],
  }));
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});

describe('workouts', () => {
  it('logging every set at the top of the range, then finishing: heavier next time, "finished …" for crew', async () => {
    const w = (await tracking.workoutOn(userId, day))!;
    const ex = w.exercises[0]!;
    for (let s = 1; s <= ex.sets; s++) await tracking.logSet(userId, w.id, { exerciseId: ex.exerciseId, setNo: s, repsDone: ex.repsMax, loadKg: ex.loadKg ?? 0, rir: 1 });
    await tracking.logSet(userId, w.id, { exerciseId: ex.exerciseId, setNo: 1, repsDone: ex.repsMax, loadKg: ex.loadKg ?? 0, rir: 1 }); // a correction, not a 4th set
    expect((await tracking.detail(userId, w.id)).exercises[0]!.logged).toHaveLength(ex.sets);
    await expect(tracking.logSet(userId, w.id, { exerciseId: 'nope', setNo: 1, repsDone: 8, loadKg: 20, rir: null })).rejects.toThrow("isn't in this workout");
    const r = await tracking.finish(userId, w.id, {});
    expect(r.next[0]).toMatchObject({ exerciseId: ex.exerciseId, change: 'load_up' });
    expect(r.next[1]!.change).toBe('same_load'); // nothing logged on the 2nd exercise: no progression
    expect(last('workout_done')).toMatchObject({ label: `finished ${w.name}`, isMiss: false, ref: { workoutId: w.id } });
    // Same weekday next week: same program, the first exercise back to the bottom of the range, heavier if it has a load.
    const next = (await tracking.workoutOn(userId, addDays(day, 7)))!;
    const e7 = next.exercises.find((e) => e.exerciseId === ex.exerciseId)!;
    expect(e7.repsMin).toBe(r.next[0]!.repsTarget);
    if (ex.loadKg !== null) expect(e7.loadKg).toBeGreaterThan(ex.loadKg);
  });

  it('skipping keeps the reason and tells crew it is a miss; the night closes workouts left open', async () => {
    const y = (await tracking.workoutOn(userId, addDays(day, -1)))!;
    await tracking.skip(userId, y.id, 'sick');
    expect((await tracking.detail(userId, y.id))).toMatchObject({ status: 'missed', note: 'sick' });
    expect(last('workout_missed')).toMatchObject({ label: `missed ${y.name}`, isMiss: true });
    const old = (await tracking.workoutOn(userId, addDays(day, -2)))!;
    await tracking.closePastWorkouts(day);
    expect((await tracking.detail(userId, old.id)).status).toBe('missed');
    const week = await tracking.trainingWeek(userId, day);
    expect(week.days).toHaveLength(7);
    expect(week.days.find((d) => d.date === day)?.status).toBe('done');
  });
});

describe('meals and steps', () => {
  it('eaten / skipped: the calories eaten are counted, and crew hears "followed 1 of 2 meals" once the day is marked', async () => {
    const plan = await engine.getTodayPlan(userId, day);
    const lunch = plan.meals.find((m) => m.slot === 'lunch')!;
    await tracking.markMeal(userId, day, 'lunch', true);
    expect(last('meals_off_target')).toBeUndefined();
    await tracking.markMeal(userId, day, 'dinner', false, 'ate out');
    expect(last('meals_off_target')).toMatchObject({ label: 'followed 1 of 2 meals', isMiss: true });
    expect((await db.dailyLog.findUnique({ where: { userId_date: { userId, date: new Date(`${day}T00:00:00Z`) } } }))?.kcal).toBe(lunch.kcal);
    await expect(tracking.markMeal(userId, addDays(day, 1), 'lunch', true)).rejects.toThrow("hasn't come");
  });

  it('steps: "hit the step target" once a day', async () => {
    const cap = (await engine.profile(userId)).stepCap;
    await engine.logSteps(userId, day, cap + 100);
    await engine.logSteps(userId, day, cap + 2000);
    expect(events.filter((e) => e.userId === userId && e.kind === 'steps_target_hit')).toHaveLength(1);
  });

  it('labels never carry a weight or a calorie number', () => {
    expect(() => activity.emit(userId, 'workout_done', 'lost 2 kg')).toThrow('health data');
    for (const e of events) expect(e.label).not.toMatch(/kg|kcal|calorie/i);
  });
});

describe('My data', () => {
  it('KPIs, journey, the daily series and the decision log; CSV export', async () => {
    for (let i = 6; i >= 0; i--) await engine.logWeight(userId, addDays(day, -i), 80 - i * 0.1);
    const r = progressRange(addDays(day, -6), day);
    const p = await engine.getProgress(userId, r.from, r.to);
    expect(p.days).toHaveLength(7);
    const t = p.days[6]!;
    expect(t).toMatchObject({ date: day, weightKg: 80, workout: 'done' });
    expect(t.kcalEaten).toBeGreaterThan(0);
    expect(t.kcalTarget).toBe(p.kpis.targets.kcal);
    expect(p.kpis.weightTrendKgPerWeek).toBeCloseTo(0.7, 1);
    expect(p.journey[0]).toMatchObject({ phase: 'pre_prep', to: null });
    expect(p.decisions.some((d) => d.kind === 'onboarding')).toBe(true);
    const csv = progressCsv(p).trim().split('\n');
    expect(csv[0]).toBe('date,weight_kg,weight_avg7_kg,steps,step_target,kcal_target,kcal_eaten,workout');
    expect(csv).toHaveLength(8);
    expect(() => progressRange(day, addDays(day, -1))).toThrow('before');
    expect(() => progressRange(addDays(day, -400), day)).toThrow('366');
    // Now: the open phase, the planned path for a muscle goal, and an empty self-check.
    expect(p.now).toMatchObject({ phase: 'pre_prep', since: day, week: 1, goalReached: false, canReachGoal: false });
    expect(p.path.map((x) => x.phase)).toEqual(['pre_prep', 'lean_bulk', 'reset', 'lean_bulk']);
    expect(p.fatigue).toEqual({ today: [], week: 0, limit: null });
  });

  it('the phase goal: refused where the scale decides; in lean bulk it sets the fat tolerance and the self-check counts', async () => {
    await expect(engine.setPhaseGoal(userId, true)).rejects.toThrow('ends on its own');
    const open = (await db.phase.findFirst({ where: { userId, endedAt: null } }))!;
    await db.phase.update({ where: { id: open.id }, data: { phase: 'lean_bulk' } });
    expect(await engine.setPhaseGoal(userId, true)).toEqual({ phase: 'lean_bulk', goalReached: true });
    await engine.logFatigue(userId, addDays(day, -2), ['fatigue', 'poor_sleep']);
    await engine.logFatigue(userId, day, ['fatigue']);
    const p = await engine.getProgress(userId, addDays(day, -6), day);
    expect(p.now).toMatchObject({ phase: 'lean_bulk', goalReached: true, canReachGoal: true });
    expect(p.fatigue).toEqual({ today: ['fatigue'], week: 2, limit: 1 });
    expect((await engine.setPhaseGoal(userId, false)).goalReached).toBe(false);
  });
});

describe('GDPR', () => {
  it('exports every plan table of the user, then erases them', async () => {
    const gdpr = new PlanUserData(db);
    const data = await gdpr.exportUserData(userId);
    expect(data.profile).toMatchObject({ userId });
    expect((data.workouts as unknown[]).length).toBeGreaterThan(2);
    expect((data.meals as unknown[]).length).toBeGreaterThan(0);
    await gdpr.deleteUserData(userId);
    expect(await db.profile.count({ where: { userId } })).toBe(0);
    expect(await db.meal.count({ where: { userId } })).toBe(0);
    expect(await db.workout.count({ where: { userId } })).toBe(0);
  });
});
