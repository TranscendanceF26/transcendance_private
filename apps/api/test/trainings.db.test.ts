// Owned by plan. My trainings: the program fitted to the onboarding answers, the no-excuse session and its progression,
// future days as previews, and the nightly clean-up. Against a real Postgres (migrated and seeded): `pnpm test:db`.
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboardingInput } from '@stepzero/contracts';
import { PrismaService } from '../src/platform/prisma.service';
import { Activity } from '../src/plan/activity';
import { addDays, mondayOf, today } from '../src/plan/dates';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { PlanEngine } from '../src/plan/plan-engine';
import { ShopProducts } from '../src/plan/shop-products';
import { PlanTracking } from '../src/plan/tracking';

const db = new PrismaService();
const activity = new Activity(new EventEmitter2());
const engine = new PlanEngine(db, new ShopProducts(db, { facts: async () => null } as unknown as OpenFoodFacts), activity);
const tracking = new PlanTracking(db, engine, activity);
const day = today();
const users: string[] = [];

async function user(answers: Record<string, unknown>) {
  const id = randomUUID();
  users.push(id);
  await db.user.create({ data: { id, email: `test-${id}@stepzero.local`, displayName: 'Test' } });
  await engine.onboard(id, onboardingInput.parse({
    sex: 'f', birthYear: 1992, heightCm: 168, weightKg: 64, job: 'desk', goal: 'muscle', usualSteps: 8000, diet: 'omnivore',
    allergens: [], dislikes: [], maxMinutes: 45, mealsPerDay: 2, weeklyBudgetEur: 120, store: null, trainingDays: [0, 1, 2, 3, 4, 5, 6], ...answers,
  }));
  return id;
}

beforeAll(async () => { await db.$connect(); });
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});

describe('the program fitted to the answers', () => {
  it('knee pain: no squats or leg extensions; a 45-minute session stays under 45 minutes', async () => {
    const u = await user({ pain: ['knee'], sessionMin: 45 });
    for (let k = 0; k < 5; k++) {
      const w = (await tracking.workoutOn(u, addDays(day, -k), 'gym'))!;
      for (const e of w.exercises) expect(e.name, w.name).not.toMatch(/squat|leg extension|leg press|lunge/i);
      const min = w.exercises.reduce((t, e) => t + e.sets * (40 + e.restS), 0) / 60 + 5;
      expect(min).toBeLessThanOrEqual(45.5);
    }
  });

  it('priority muscles get an extra set', async () => {
    const plain = await user({ sessionMin: 75 }), glutes = await user({ priorities: ['glutes'], sessionMin: 75 });
    const thursday = addDays(mondayOf(day), -4); // training every day: Thursday is Lower 2, with hip thrusts
    const sets = async (u: string) => (await tracking.workoutOn(u, thursday, 'gym'))!.exercises.map((e) => [e.exerciseId, e.sets]);
    // Same day, same program, no time cut: only the priority exercise differs.
    const a = new Map(await sets(plain) as [string, number][]), b = new Map(await sets(glutes) as [string, number][]);
    for (const [id, s] of b) if (id !== 'hip-thrust') expect(s).toBe(a.get(id));
    expect(b.get('hip-thrust')).toBe(a.get('hip-thrust')! + 1);
  });
});

describe('no-excuse', () => {
  it('home users get no-excuse by default; "felt easy" adds 5 s of work next time, without logging sets', async () => {
    const u = await user({ place: 'home' });
    const w = (await tracking.workoutOn(u, addDays(day, -7)))!;
    expect(w).toMatchObject({ type: 'no_excuse', rounds: expect.any(Number) });
    expect(w.exercises[0]!.workS).toBeGreaterThan(0);
    expect(w.exercises[0]!.videoUrl === null || w.exercises[0]!.videoUrl.startsWith('/video/')).toBe(true);
    const r = await tracking.finish(u, w.id!, { easy: true });
    expect(r.next[0]!.reason).toContain('+5 s');
    expect((await tracking.detail(u, w.id!)).feltEasy).toBe(true);
    const again = (await tracking.workoutOn(u, day))!;
    expect(again.exercises[0]!.workS).toBe(w.exercises[0]!.workS! + 5);
  });

  it('a rest day has no workout, unless a no-excuse session is asked for', async () => {
    const u = await user({ trainingDays: [0, 2, 4] });
    const week = await tracking.trainingWeek(u, day);
    const rest = week.days.find((d) => d.rest)!;
    expect(week.days).toHaveLength(7);
    expect(rest).toMatchObject({ type: null, name: 'Rest', workoutId: null });
    expect(await tracking.workoutOn(u, rest.date)).toBeNull();
    expect((await tracking.workoutOn(u, rest.date, 'no_excuse'))?.type).toBe('no_excuse');
  });
});

describe('future days and the night', () => {
  it('a future day is a preview: not saved, can\'t be logged', async () => {
    const u = await user({});
    const w = (await tracking.workoutOn(u, addDays(day, 2)))!;
    expect(w.id).toBeNull();
    expect(await db.workout.count({ where: { userId: u } })).toBe(0);
  });

  it('the option not taken is removed; an untouched training day is missed once', async () => {
    const u = await user({});
    const done = (await tracking.workoutOn(u, addDays(day, -3), 'gym'))!;
    await tracking.workoutOn(u, addDays(day, -3), 'no_excuse');
    const e = done.exercises[0]!;
    await tracking.logSet(u, done.id!, { exerciseId: e.exerciseId, setNo: 1, repsDone: e.repsMin, loadKg: e.loadKg, rir: 2 });
    await tracking.workoutOn(u, addDays(day, -4), 'gym');
    await tracking.workoutOn(u, addDays(day, -4), 'no_excuse');
    await tracking.closePastWorkouts(day);
    const rows = await db.workout.findMany({ where: { userId: u }, orderBy: { date: 'asc' } });
    expect(rows.map((w) => [w.type, w.status])).toEqual([['gym', 'missed'], ['gym', 'done']]);
    const week = await tracking.trainingWeek(u, addDays(day, -3));
    expect(week.days.find((d) => d.date === addDays(day, -3))).toMatchObject({ status: 'done', type: 'gym' });
  });
});
