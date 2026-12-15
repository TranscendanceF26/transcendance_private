import { describe, expect, it } from 'vitest';
import type { Progress } from '@stepzero/contracts';
import { doneCount, heroOf, planStrip, progressText, questsOf, routeTiles, tileSub } from './quests';

const T = '2026-12-12';
const day = (o: Partial<Progress['days'][number]> = {}): Progress['days'][number] =>
  ({ date: T, weightKg: null, weightAvg7Kg: null, steps: null, stepTarget: 10500, kcalTarget: 2250, kcalEaten: null, workout: null, ...o });
const progress = (o: Partial<Progress> = {}): Progress => ({
  from: T, to: T, showNumbers: true,
  kpis: { stepsToday: 0, stepsPerRemainingDay: 10500, weeklyStepTarget: 73500, stepsThisWeek: 0, weightKg: null, weightAvg7Kg: null, weightTrendKgPerWeek: null, targets: { kcal: 2250, proteinG: 160, fatG: 70, carbsG: 250, fibreG: 30 } },
  journey: [], days: [day()], decisions: [], now: null, path: [], fatigue: { today: [], week: 0, limit: null }, ...o,
});
const meals = { date: T, meals: [
  { slot: 'lunch' as const, recipeId: 'r1', name: 'Beef & sweet potato chili', subtitle: '', minutes: 35, kcal: 700, proteinG: 45, eaten: null },
  { slot: 'dinner' as const, recipeId: 'r2', name: 'Red bean soup', subtitle: '', minutes: 30, kcal: 700, proteinG: 40, eaten: true },
] };
const gymDay = { date: T, rest: false, type: 'gym' as const, name: 'Lower 2', workoutId: 'w1', status: 'planned' as const };
const restDay = { date: T, rest: true, type: null, name: 'Rest', workoutId: null, status: 'planned' as const };

// The three user shapes of CLAUDE.md "Tips": fat loss (4 phases), unsure (Step Zero only), muscle (the cycle).
const FAT = [{ phase: 'pre_prep', title: 'Pre-prep', text: 'a' }, { phase: 'deficit_down', title: 'Fat loss', text: 'b' }, { phase: 'reverse', title: 'Reverse diet', text: 'c' }, { phase: 'step_zero', title: 'Step Zero', text: 'd' }];
const UNSURE = [{ phase: 'step_zero', title: 'Step Zero', text: 'd' }];
const MUSCLE = [{ phase: 'pre_prep', title: 'Pre-prep', text: 'a' }, { phase: 'lean_bulk', title: 'Lean bulk', text: 'e' }, { phase: 'reset', title: 'Reset', text: 'f' }, { phase: 'lean_bulk', title: 'Lean bulk', text: 'e' }, { phase: 'reset', title: 'Reset', text: 'f' }];
const now = (phase: string, week = 3) => ({ phase, since: '2026-11-22', week, maintenanceKcal: 2450, weightAtStartKg: 80, weightChangeKg: -1.6, goalReached: false, canReachGoal: true });

describe('questsOf', () => {
  it('five quests on a training day, in the panel order, meals and training linked', () => {
    const q = questsOf(T, progress(), meals, gymDay);
    expect(q.map((x) => x.kind)).toEqual(['weight', 'steps', 'lunch', 'dinner', 'training']);
    expect(q.map((x) => x.done)).toEqual([false, false, false, true, false]);
    expect(q[2]!.href).toBe('/meals/2026-12-12/lunch'); expect(q[4]!.href).toBe('/trainings/2026-12-12/gym');
    expect(progressText(q)).toBe('1 / 5 DONE');
  });
  it('logging completes weight and steps, 0 steps included; the target only colours', () => {
    const q = questsOf(T, progress({ days: [day({ weightKg: 78.4, steps: 0 })] }), null, null);
    expect(q).toHaveLength(2);
    expect(q[0]!.done && q[1]!.done).toBe(true);
    expect(q[0]!.text).toBe('78.4 kg logged today.'); expect(q[1]!.text).toBe('0 of 10,500 target steps logged.');
  });
  it('a rest day counts as training done; a skipped meal is not done', () => {
    const q = questsOf(T, progress(), { ...meals, meals: [{ ...meals.meals[0]!, eaten: false }] }, restDay);
    expect(q.find((x) => x.kind === 'training')).toMatchObject({ done: true, state: 'Rest day' });
    expect(q.find((x) => x.kind === 'lunch')).toMatchObject({ done: false, state: 'Skipped' });
    expect(doneCount(q)).toEqual({ done: 1, of: 4 });
  });
});

describe('planStrip', () => {
  it('shows the engine words only, calories always (one program for everyone)', () => {
    const p = progress({ now: now('deficit_down'), decisions: [{ at: `${T}T03:00:00Z`, kind: 'daily_decision', applied: true, reason: 'Weight stable for 72 h: −200 kcal (carbs 250 → 200 g).' }] });
    expect(planStrip(T, p, gymDay)).toEqual({ kcal: '2,250 kcal', steps: '10,500 steps', session: 'Lower 2', note: 'Weight stable for 72 h: −200 kcal (carbs 250 → 200 g).' });
    expect(planStrip(T, p, restDay)).toMatchObject({ kcal: '2,250 kcal', session: 'Rest day' });
    expect(planStrip(T, progress(), null).session).toBe('Your plan starts Monday');
  });
});

describe('routeTiles and heroOf', () => {
  it('fat loss: 4 worlds then Disneyland; the open phase is the only current tile', () => {
    const p = progress({ path: FAT, journey: [{ phase: 'pre_prep', from: '2026-11-01', to: '2026-11-22' }, { phase: 'deficit_down', from: '2026-11-22', to: null }], now: now('deficit_down') });
    const t = routeTiles(p.path, p.journey);
    expect(t.map((x) => `${x.world}:${x.state}`)).toEqual(['preprep:done', 'grind:current', 'reverse:next', 'stepzero:next', 'disney:final']);
    expect(tileSub(t[1]!, 3)).toBe('Current world · W.3'); expect(tileSub(t[0]!, 3)).toBe('Completed'); expect(tileSub(t[4]!, 3)).toBe('Final destination');
    expect(heroOf(p)).toMatchObject({ world: 'grind', kicker: 'WORLD 02 / 04 · WEEK 3', title: 'THE GRIND', strong: false });
  });
  it('climbing back stays on The Grind with its own tagline', () => {
    const p = progress({ path: FAT, journey: [{ phase: 'deficit_down', from: '2026-11-01', to: '2026-12-01' }, { phase: 'deficit_up', from: '2026-12-01', to: null }], now: now('deficit_up', 1) });
    expect(routeTiles(p.path, p.journey).map((x) => `${x.world}:${x.state}`)).toEqual(['preprep:next', 'grind:current', 'reverse:next', 'stepzero:next', 'disney:final']);
    expect(heroOf(p)).toMatchObject({ kicker: 'WORLD 02 / 04 · CYCLE 2 · WEEK 1', tag: 'Climbing back. Same mountain, fresh legs.' });
  });
  it('unsure: Step Zero only, WORLD 01 / 01', () => {
    const p = progress({ path: UNSURE, journey: [{ phase: 'step_zero', from: '2026-12-01', to: null }], now: now('step_zero', 2) });
    expect(routeTiles(p.path, p.journey).map((x) => x.world)).toEqual(['stepzero', 'disney']);
    expect(heroOf(p).kicker).toBe('WORLD 01 / 01 · WEEK 2');
  });
  it('muscle: each world once with "repeats", cycles counted, strong sprite from the second lean bulk', () => {
    const p = progress({ path: MUSCLE, journey: [
      { phase: 'pre_prep', from: '2026-01-01', to: '2026-02-01' }, { phase: 'lean_bulk', from: '2026-02-01', to: '2026-08-01' },
      { phase: 'reset', from: '2026-08-01', to: '2026-09-10' }, { phase: 'lean_bulk', from: '2026-09-10', to: null }], now: now('lean_bulk', 3) });
    const t = routeTiles(p.path, p.journey);
    expect(t.map((x) => `${x.world}:${x.state}${x.repeats ? '↺' : ''}`)).toEqual(['preprep:done', 'leanbulk:current↺', 'reset:done↺', 'disney:final']);
    expect(heroOf(p)).toMatchObject({ kicker: 'WORLD 02 / 03 · CYCLE 2 · WEEK 3', strong: true });
  });
  it('the reverse diet after a reset is Disneyland: the last tile is current, the hero is the final destination', () => {
    const journey = [{ phase: 'pre_prep', from: '2026-01-01', to: '2026-02-01' }, { phase: 'lean_bulk', from: '2026-02-01', to: '2026-08-01' },
      { phase: 'reset', from: '2026-08-01', to: '2026-09-10' }, { phase: 'reverse', from: '2026-09-10', to: null }];
    const p = progress({ path: MUSCLE, journey, now: now('reverse', 2) });
    expect(routeTiles(p.path, p.journey).map((x) => `${x.world}:${x.state}`)).toEqual(['preprep:done', 'leanbulk:done', 'reset:done', 'disney:current']);
    expect(heroOf(p)).toMatchObject({ world: 'disney', kicker: 'THE FINAL DESTINATION · WEEK 2', title: 'DISNEYLAND' });
    // the next lean bulk takes its own world again; Disneyland stays on the map as lived
    const next = progress({ path: MUSCLE, journey: [...journey.slice(0, 3), { phase: 'reverse', from: '2026-09-10', to: '2026-10-01' }, { phase: 'lean_bulk', from: '2026-10-01', to: null }], now: now('lean_bulk', 1) });
    expect(heroOf(next).world).toBe('leanbulk');
    expect(routeTiles(next.path, next.journey).at(-1)).toMatchObject({ world: 'disney', state: 'done', from: '2026-09-10', to: '2026-10-01' });
  });
  it('the first reverse diet (after fat loss) is still the stairway', () => {
    const p = progress({ path: FAT, journey: [{ phase: 'deficit_down', from: '2026-11-01', to: '2026-12-01' }, { phase: 'reverse', from: '2026-12-01', to: null }], now: now('reverse', 1) });
    expect(heroOf(p).world).toBe('reverse');
    expect(routeTiles(p.path, p.journey).at(-1)).toMatchObject({ world: 'disney', state: 'final' });
  });
  it('a phase lived off the plan gets its own tile where it happened', () => {
    const t = routeTiles(UNSURE, [{ phase: 'reverse', from: '2026-10-01', to: '2026-11-01' }, { phase: 'step_zero', from: '2026-11-01', to: null }]);
    expect(t.map((x) => `${x.world}:${x.state}`)).toEqual(['reverse:done', 'stepzero:current', 'disney:final']);
  });
});
