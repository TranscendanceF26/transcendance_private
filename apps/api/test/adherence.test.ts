// Owned by plan. The adherence rules crew's Today board and week ranking read: perfect day, streak, week counts.
import { describe, expect, it } from 'vitest';
import { perfect, streak, weekOf, workoutOf, type DayFacts } from '../src/plan/adherence';

const day = (o: Partial<DayFacts> = {}): DayFacts => ({ workout: null, steps: 9000, mealsFollowed: 2, mealsPlanned: 2, ...o });
const TARGET = 8000;

describe('perfect day', () => {
  it('needs the step target, every planned meal and the workout', () => {
    expect(perfect(day(), TARGET)).toBe(true);
    expect(perfect(day({ steps: 7999 }), TARGET)).toBe(false);
    expect(perfect(day({ mealsFollowed: 1 }), TARGET)).toBe(false);
    expect(perfect(day({ workout: { name: 'Upper 1', done: false } }), TARGET)).toBe(false);
    expect(perfect(day({ workout: { name: 'Upper 1', done: true } }), TARGET)).toBe(true);
  });
  it('a rest day or a day without meals planned only needs the steps', () => {
    expect(perfect(day({ mealsFollowed: 0, mealsPlanned: 0 }), TARGET)).toBe(true);
    expect(perfect(day({ steps: 0, mealsFollowed: 0, mealsPlanned: 0 }), TARGET)).toBe(false);
  });
});

describe('streak', () => {
  const days = (map: Record<string, DayFacts>) => (d: string) => map[d] ?? day({ steps: 0 });
  it('counts perfect days in a row, today included once it is perfect', () => {
    const f = days({ '2026-12-10': day(), '2026-12-11': day(), '2026-12-12': day() });
    expect(streak('2026-12-12', TARGET, f)).toBe(3);
  });
  it('a day still in progress does not break the streak', () => {
    const f = days({ '2026-12-10': day(), '2026-12-11': day(), '2026-12-12': day({ steps: 2000 }) });
    expect(streak('2026-12-12', TARGET, f)).toBe(2);
  });
  it('stops at the first day that was not perfect', () => {
    const f = days({ '2026-12-09': day(), '2026-12-10': day({ mealsFollowed: 0 }), '2026-12-11': day(), '2026-12-12': day() });
    expect(streak('2026-12-12', TARGET, f)).toBe(2);
  });
  it('is 0 with nothing done, and never counts further back than the limit', () => {
    expect(streak('2026-12-12', TARGET, days({}))).toBe(0);
    expect(streak('2026-12-12', TARGET, () => day(), 5)).toBe(5);
  });
});

describe('week', () => {
  it('counts what was planned and what was done, day by day', () => {
    const w = weekOf([
      day({ workout: { name: 'Upper 1', done: true } }),
      day({ steps: 3000, mealsFollowed: 1 }),
      day({ workout: { name: 'Lower 1', done: false }, mealsPlanned: 3, mealsFollowed: 3 }),
    ], TARGET);
    expect(w).toEqual({ workoutsDone: 1, workoutsPlanned: 2, stepDaysHit: 2, stepDaysPlanned: 3, mealsFollowed: 6, mealsPlanned: 7 });
  });
  it('an empty week is all zeros', () => {
    expect(weekOf([], TARGET)).toEqual({ workoutsDone: 0, workoutsPlanned: 0, stepDaysHit: 0, stepDaysPlanned: 0, mealsFollowed: 0, mealsPlanned: 0 });
  });
});

describe('workout of the day', () => {
  // Trains Monday (0) and Wednesday (2), at the gym. 2026-12-07 is a Monday.
  const program = { trainingDays: [0, 2], place: 'gym', pain: [], priorities: [], sessionMin: 60 };
  const names = (id: string) => ({ 'gym-u1': 'Upper 1', 'gym-l1': 'Lower 1' } as Record<string, string>)[id];
  it('is null on a rest day, even if a session was opened', () => {
    expect(workoutOf(program, '2026-12-08', [{ type: 'no_excuse', name: 'Full body, no equipment', status: 'planned' }], names)).toBeNull();
  });
  it('on a training day, takes the program template name until a session is saved', () => {
    expect(workoutOf(program, '2026-12-07', [], names)).toEqual({ name: 'Upper 1', done: false });
  });
  it('is done when the session or its no-excuse version was finished', () => {
    expect(workoutOf(program, '2026-12-07', [{ type: 'gym', name: 'Upper 1', status: 'done' }], names)).toEqual({ name: 'Upper 1', done: true });
    expect(workoutOf(program, '2026-12-07', [{ type: 'gym', name: 'Upper 1', status: 'planned' }, { type: 'no_excuse', name: 'Upper, no equipment', status: 'done' }], names))
      .toEqual({ name: 'Upper, no equipment', done: true });
  });
});
