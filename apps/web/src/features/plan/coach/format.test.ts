import { describe, expect, it } from 'vitest';
import type { MealsWeek, TrainingWeek } from '@stepzero/contracts';
import { parseSse, refusal, subjectsOf } from './format';

describe('parseSse', () => {
  it('reads whole messages and keeps a half message for the next chunk', () => {
    const a = parseSse('data: {"type":"text","text":"Hel"}\n\ndata: {"type":"text","text":"lo"}\n\ndata: {"type":"do');
    expect(a.events).toEqual([{ type: 'text', text: 'Hel' }, { type: 'text', text: 'lo' }]);
    const b = parseSse(a.rest + 'ne","left":3}\n\n');
    expect(b.events).toEqual([{ type: 'done', left: 3 }]);
    expect(b.rest).toBe('');
  });
  it('skips comments, broken lines and CRLF line ends', () => {
    expect(parseSse(': ping\n\ndata: {oops}\n\ndata: {"type":"done","left":0}\r\n\r\n').events).toEqual([{ type: 'done', left: 0 }]);
    expect(parseSse('data: 12\n\n').events).toEqual([]);
  });
});

describe('refusal', () => {
  it('ends the engine reason like a sentence', () => {
    expect(refusal('Reps stay between 5 and 30')).toBe('Reps stay between 5 and 30.');
    expect(refusal('No.')).toBe('No.');
  });
});

describe('coach subjects', () => {
  const day = '2026-12-12';
  const meals = { date: day, meals: [
    { slot: 'lunch', recipeId: 'a', name: 'Chili', subtitle: '', minutes: 35, kcal: 0, proteinG: 0, eaten: true },
    { slot: 'dinner', recipeId: 'b', name: 'Soup', subtitle: '', minutes: 30, kcal: 0, proteinG: 0, eaten: null },
  ] } as MealsWeek['days'][number];
  const gym = { date: day, rest: false, type: 'gym', name: 'Lower 2', workoutId: 'w', status: 'planned' } as TrainingWeek['days'][number];
  it('puts the workout first, then the meals', () => {
    expect(subjectsOf(gym, meals)).toEqual([
      { thread: 'workout', refId: '2026-12-12:gym', title: 'Lower 2', sub: "Today's workout · gym" },
      { thread: 'meal', refId: '2026-12-12:lunch', title: 'Lunch: Chili', sub: '35 min · cooked' },
      { thread: 'meal', refId: '2026-12-12:dinner', title: 'Dinner: Soup', sub: '30 min · not cooked' },
    ]);
  });
  it('has no workout on a rest day, and nothing without a plan', () => {
    expect(subjectsOf({ ...gym, rest: true, type: null }, meals).map((s) => s.thread)).toEqual(['meal', 'meal']);
    expect(subjectsOf(undefined, undefined)).toEqual([]);
  });
});
