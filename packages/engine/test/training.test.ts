import { describe, expect, it } from 'vitest';
import { checkPriorities, restSeconds, initialStepCap, nextInterval, nextSession, stepsPerRemainingDay, validateChange, weeklySets, type Prescription } from '../src';

describe('steps', () => {
  it('cap = usual + 2,000, rounded to 500, within 8k–20k', () => {
    expect(initialStepCap(7300)).toBe(9500);
    expect(initialStepCap(2000)).toBe(8000);
    expect(initialStepCap(25000)).toBe(20000);
  });
  it('a low day is made up over the rest of the week', () => {
    expect(stepsPerRemainingDay(11000, 3 * 11000 - 9000, 4)).toBe(13300); // 9k short over 4 days
    expect(stepsPerRemainingDay(11000, 80000, 2)).toBe(0);
  });
});

describe('volume', () => {
  it('starts at the low end of each range', () => {
    expect([weeklySets('maintenance'), weeklySets('moderate'), weeklySets('priority')]).toEqual([3, 6, 12]);
    expect(weeklySets('maintenance', 10)).toBe(5);
  });
  it('max 3 priority muscles', () => {
    expect(checkPriorities(['chest', 'back', 'glutes'])).toBeNull();
    expect(checkPriorities(['chest', 'back', 'glutes', 'arms'])).toContain('at most 3');
  });
});

describe('double progression', () => {
  const squat: Prescription = { exerciseId: 'split-squat', body: 'lower', sets: 3, repsMin: 8, repsMax: 10, loadKg: 30 };
  const bench: Prescription = { ...squat, exerciseId: 'bench', body: 'upper' };
  const sets = (reps: number[], rir = 1) => reps.map((r) => ({ reps: r, loadKg: 30, rir, done: true }));
  it('all sets at the top at ≤ 2 RIR: +5 kg lower, +2.5 kg upper, back to 8 reps', () => {
    expect(nextSession(squat, sets([10, 10, 10]))).toMatchObject({ loadKg: 35, repsTarget: 8, change: 'load_up' });
    expect(nextSession(bench, sets([10, 10, 10])).loadKg).toBe(32.5);
  });
  it('top reps but 3 RIR: not yet', () => expect(nextSession(squat, sets([10, 10, 10], 3)).change).toBe('more_reps'));
  it('in the range: same load, one more rep', () => expect(nextSession(squat, sets([9, 8, 8]))).toMatchObject({ loadKg: 30, repsTarget: 9 }));
  it('under the range: same load', () => expect(nextSession(squat, sets([7, 6, 6])).change).toBe('same_load'));
  it("a missed session doesn't progress", () => expect(nextSession(squat, null)).toMatchObject({ loadKg: 30, change: 'same_load' }));
});

describe('no-excuse', () => {
  it('+5 s when easy, harder variant at the cap', () => {
    expect(nextInterval(40, true)).toEqual({ workS: 45, harderVariant: false });
    expect(nextInterval(40, false)).toEqual({ workS: 40, harderVariant: false });
    expect(nextInterval(60, true)).toEqual({ workS: 45, harderVariant: true });
  });
});

describe('validating what Claude proposes', () => {
  const ctx = { floorKcal: 1770, injuredAreas: ['knee'], exerciseAreas: { 'split-squat': ['knee', 'quads'], 'hip-thrust': ['glutes'] }, repRange: { min: 5, max: 15 } };
  it('refuses calories under the floor, with the reason', () => {
    const r = validateChange({ kind: 'kcal_target', kcal: 1600, reason: 'faster' }, ctx);
    expect(r).toMatchObject({ applied: false, reason: expect.stringContaining('1770') });
  });
  it('refuses an exercise that loads an injured area', () => {
    expect(validateChange({ kind: 'swap_exercise', date: '2027-01-15', from: 'hip-thrust', to: 'split-squat', reason: '' }, ctx).applied).toBe(false);
    expect(validateChange({ kind: 'swap_exercise', date: '2027-01-15', from: 'split-squat', to: 'hip-thrust', reason: 'knee' }, ctx).applied).toBe(true);
  });
  it('keeps reps within 5–15', () => {
    expect(validateChange({ kind: 'set_reps', exerciseId: 'x', sets: 3, repsMin: 3, repsMax: 5, loadKg: null }, ctx).applied).toBe(false);
    expect(validateChange({ kind: 'set_reps', exerciseId: 'x', sets: 3, repsMin: 8, repsMax: 12, loadKg: 40 }, ctx).applied).toBe(true);
  });
});

describe('rest (guide)', () => {
  it('isolation 1:30–2:00, compound 3–5 min', () => {
    expect(restSeconds('isolation')).toEqual([90, 120]);
    expect(restSeconds('compound')).toEqual([180, 300]);
  });
});
