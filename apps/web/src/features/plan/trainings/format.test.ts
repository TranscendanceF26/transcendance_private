import { describe, expect, it } from 'vitest';
import { addDays, circuit, lastTimeText, minutes, mmss, mondayOf, target } from './format';

const ex = (o: object) => ({ exerciseId: 'x', name: 'X', sets: 3, repsMin: 8, repsMax: 12, loadKg: 20, restS: 120, rir: 2, workS: null, muscle: null, cue: null, videoUrl: null, logged: [], lastTime: null, ...o });

describe('My trainings helpers', () => {
  it('formats times, targets and last time', () => {
    expect(mmss(90)).toBe('1:30');
    expect(mmss(5)).toBe('0:05');
    expect(target({ repsMin: 8, repsMax: 12, loadKg: 26 })).toBe('8–12 reps · 26 kg');
    expect(target({ repsMin: 10, repsMax: 10, loadKg: null })).toBe('10 reps · bodyweight');
    expect(lastTimeText(null)).toBe('First time');
    expect(lastTimeText({ date: '2026-12-01', sets: [{ reps: 9, loadKg: 26 }, { reps: 8, loadKg: 26 }] })).toBe('9, 8 × 26 kg');
  });
  it('dates: Monday of the week, adding days across months', () => {
    expect(mondayOf('2026-12-08')).toBe('2026-12-07');
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02');
  });
  it('estimates the minutes like the engine', () => {
    expect(minutes({ type: 'gym', rounds: null, exercises: [ex({}), ex({ restS: 180 })] })).toBe(Math.round((3 * 160 + 3 * 220) / 60) + 5);
  });
  it('a circuit: work and rest per exercise, a round rest between rounds, no rest after the last exercise', () => {
    const c = circuit({ rounds: 2, exercises: [ex({ workS: 45, restS: 15 }), ex({ workS: 30, restS: 30 })] });
    expect(c.map((s) => `${s.kind}${s.s}`)).toEqual(['work45', 'rest15', 'work30', 'round90', 'work45', 'rest15', 'work30']);
  });
});
