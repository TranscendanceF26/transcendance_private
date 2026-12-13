// Owned by plan. Ask the coach, with a stand-in for Claude (no key, no network): what the model is told, what it may do
// (save a note, propose a change the engine checks), the daily limit, and what a failed answer leaves behind. `pnpm test:db`.
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { onboardingInput, type CoachAsk, type CoachEvent } from '@stepzero/contracts';
import { PrismaService } from '../src/platform/prisma.service';
import { Activity } from '../src/plan/activity';
import { Coach } from '../src/plan/coach';
import { CoachError, CoachLlm, type CoachHandlers } from '../src/plan/coach-llm';
import { today } from '../src/plan/dates';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { PlanEngine } from '../src/plan/plan-engine';
import { ShopProducts } from '../src/plan/shop-products';
import { PlanTracking } from '../src/plan/tracking';

type Chat = Parameters<CoachLlm['chat']>[0];
/** A coach that runs a script instead of calling Claude, and remembers what it was sent. */
class FakeLlm extends CoachLlm {
  available = true;
  seen: Chat | null = null;
  script: (on: CoachHandlers) => Promise<void> = async (on) => on.text('Fine.');
  async chat(i: Chat, on: CoachHandlers) {
    this.seen = i;
    await this.script(on);
  }
}

const db = new PrismaService();
const engine = new PlanEngine(db, new ShopProducts(db, { facts: async () => null } as unknown as OpenFoodFacts), new Activity(new EventEmitter2()));
const tracking = new PlanTracking(db, engine, new Activity(new EventEmitter2()));
const llm = new FakeLlm();
/** Everything the model was told, both parts of the system prompt. */
const sys = () => `${llm.seen!.system.fixed}\n${llm.seen!.system.live}`;
const coach = new Coach(db, engine, tracking, llm);
const users: string[] = [];
const day = today();
const workout: Pick<CoachAsk, 'thread' | 'refId'> = { thread: 'workout', refId: `${day}:gym` };

async function user(answers: Record<string, unknown> = {}) {
  const id = randomUUID();
  users.push(id);
  await db.user.create({ data: { id, email: `test-${id}@stepzero.local`, displayName: 'Test' } });
  await engine.onboard(id, onboardingInput.parse({
    sex: 'f', birthYear: 1992, heightCm: 168, weightKg: 66, job: 'desk', goal: 'lose', usualSteps: 7000, diet: 'omnivore',
    allergens: [], dislikes: [], maxMinutes: 45, mealsPerDay: 2, weeklyBudgetEur: 100, store: null, trainingDays: [0, 1, 2, 3, 4, 5, 6], ...answers,
  }));
  return id;
}
async function ask(u: string, message: string, to: Pick<CoachAsk, 'thread' | 'refId'> = workout) {
  const events: CoachEvent[] = [];
  await coach.ask(u, { ...to, message }, (e) => events.push(e), new AbortController().signal);
  return events;
}

afterEach(() => {
  delete process.env.COACH_DAILY_LIMIT;
  llm.available = true;
  llm.script = async (on) => on.text('Fine.');
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});

describe('Ask the coach', () => {
  it('streams the answer, keeps the conversation, and tells the model about the workout, not about numbers it must not say', async () => {
    const u = await user();
    llm.script = async (on) => { on.text('Rest '); on.text('more.'); };
    const events = await ask(u, 'My legs are sore');
    expect(events.map((e) => e.type)).toEqual(['text', 'text', 'done']);
    expect(events[2]).toMatchObject({ left: 29 });
    const w = (await tracking.workoutOn(u, day, 'gym'))!;
    expect(sys()).toContain(w.exercises[0]!.name);
    expect(sys()).toContain('kcal'); // numbers are shown to this user
    const h = await coach.history(u, 'workout', workout.refId);
    expect(h.messages.map((m) => [m.role, m.content])).toEqual([['user', 'My legs are sore'], ['assistant', 'Rest more.']]);
    expect(h).toMatchObject({ left: 29, limit: 30, available: true });
    // The next question carries the conversation so far.
    await ask(u, 'And tomorrow?');
    expect(llm.seen!.history.map((t) => t.content)).toEqual(['My legs are sore', 'Rest more.', 'And tomorrow?']);
    // Another thread starts empty.
    expect((await coach.history(u, 'workout', `${day}:no_excuse`)).messages).toHaveLength(0);
  });

  it('knows the program and the user\'s file; the fixed part is the same for every user (cached)', async () => {
    const a = await user(), b = await user({ goal: 'muscle' });
    await ask(a, 'Why am I in Pre-prep?');
    const first = llm.seen!.system;
    expect(first.fixed).toContain('THE WORLD MAP');
    expect(first.live).toContain("THE USER'S FILE");
    expect(first.live).toContain('Current world: Pre-prep');
    await ask(b, 'What is a lean bulk?');
    expect(llm.seen!.system.fixed).toBe(first.fixed);
    expect(llm.seen!.system.live).toContain('Lean Bulk');
  });
  it('what the user told Claude through the MCP reaches the coach', async () => {
    const u = await user();
    await engine.addContextNote(u, 'Prefers dinners under 30 minutes on weekdays.', 'mcp');
    await ask(u, 'Any idea for tonight?');
    expect(sys()).toContain('Prefers dinners under 30 minutes on weekdays.');
  });

  it('a profile flagged noNumbers (an older account) is never told them, and the model is told never to say them', async () => {
    const u = await user();
    await db.profile.update({ where: { userId: u }, data: { noNumbers: true } });
    await ask(u, 'How is this session?');
    expect(sys()).not.toMatch(/\d+ kcal/);
    expect(sys()).toContain('never state calories');
  });

  it('what the user tells it becomes a note; an injury also fits the next workouts; a change goes through the engine', async () => {
    const u = await user();
    const w = (await tracking.workoutOn(u, day, 'gym'))!;
    llm.script = async (on) => {
      expect(await on.tool('save_note', { type: 'injury', text: 'Left knee hurts on squats.', area: 'knee' })).toBe('Saved.');
      expect(await on.tool('save_note', { type: 'injury' })).toContain('Not saved');
      const r = await on.tool('propose_changes', { changes: [{ kind: 'set_reps', exerciseId: w.exercises[0]!.exerciseId, sets: 3, repsMin: 1, repsMax: 40, loadKg: null }] });
      expect(r).toContain('refused');
      expect(await on.tool('propose_changes', { changes: [{ kind: 'kcal_target', kcal: 1000, reason: 'x' }] })).toContain('Nothing was proposed'); // calories aren't the chat's to change
      on.text('Noted.');
    };
    const events = await ask(u, 'My knee hurts');
    expect(events.map((e) => e.type)).toEqual(['note', 'changes', 'text', 'done']);
    expect(events[1]).toMatchObject({ results: [{ applied: false }] });
    expect(await db.contextNote.findFirst({ where: { userId: u, source: 'chat' } })).toMatchObject({ type: 'injury', payload: { area: 'knee' } });
    expect((await db.profile.findUniqueOrThrow({ where: { userId: u } })).pain).toContain('knee');
  });

  it('a day has a limit; a failed answer is not counted and leaves nothing; one answer at a time; unknown threads are 404', async () => {
    const u = await user();
    process.env.COACH_DAILY_LIMIT = '2';
    llm.script = async () => { throw new CoachError('busy', 'The coach is busy right now.'); };
    expect(await ask(u, 'one')).toEqual([{ type: 'error', code: 'busy', message: 'The coach is busy right now.' }]);
    expect(await db.chatMessage.count({ where: { userId: u } })).toBe(0);
    llm.script = async (on) => on.text('ok');
    await ask(u, 'one');
    await ask(u, 'two');
    await expect(ask(u, 'three')).rejects.toMatchObject({ status: 429 });
    expect(await coach.history(u, 'workout', workout.refId)).toMatchObject({ left: 0, limit: 2 });

    const v = await user();
    let release!: () => void;
    llm.script = async (on) => { on.text('…'); await new Promise<void>((r) => (release = r)); };
    const first = ask(v, 'slow one');
    await new Promise((r) => setTimeout(r, 100));
    await expect(ask(v, 'impatient')).rejects.toMatchObject({ status: 409 });
    release();
    await first;

    await expect(ask(v, 'x', { thread: 'meal', refId: `${day}:snack` })).rejects.toMatchObject({ status: 404 });
    await expect(ask(v, 'x', { thread: 'workout', refId: 'nope' })).rejects.toMatchObject({ status: 404 });
  });

  it('without a Claude key the chat says so, and keeps nothing', async () => {
    const u = await user();
    llm.available = false;
    expect(await ask(u, 'hello')).toEqual([{ type: 'error', code: 'unavailable', message: 'The coach is switched off on this server.' }]);
    expect(await db.chatMessage.count({ where: { userId: u } })).toBe(0);
    expect((await coach.history(u, 'workout', workout.refId)).available).toBe(false);
  });
});
