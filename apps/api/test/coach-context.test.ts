// Owned by plan. What the coach is told about the program and about the user (pure, no database).
import { describe, expect, it } from 'vitest';
import type { Progress } from '@stepzero/contracts';
import { RULES } from '@stepzero/engine';
import { program, userFile } from '../src/plan/coach-context';

const T = '2026-12-13';
const day = (date: string, o: Partial<Progress['days'][number]> = {}): Progress['days'][number] =>
  ({ date, weightKg: null, weightAvg7Kg: null, steps: null, stepTarget: 8000, kcalTarget: 2300, kcalEaten: null, workout: null, ...o });
const days: Progress['days'] = [];
for (let i = 41; i >= 0; i--) {
  const d = new Date(Date.parse(T) - i * 86_400_000).toISOString().slice(0, 10);
  days.push(day(d, { weightKg: 81 - (41 - i) * 0.03, weightAvg7Kg: Math.round((81.2 - (41 - i) * 0.03) * 10) / 10, steps: i % 3 ? 9000 : 6000, kcalEaten: i < 3 ? 2250 : null, workout: i % 2 ? 'done' : null }));
}
const base: Progress = {
  from: days[0]!.date, to: T, showNumbers: true,
  kpis: { stepsToday: 9000, stepsPerRemainingDay: 8000, weeklyStepTarget: 56000, stepsThisWeek: 54000, weightKg: 79.8, weightAvg7Kg: 80.1, weightTrendKgPerWeek: -0.3, targets: { kcal: 2300, proteinG: 150, fatG: 75, carbsG: 255, fibreG: 35 } },
  journey: [{ phase: 'pre_prep', from: '2026-11-01', to: '2026-11-22' }, { phase: 'deficit_down', from: '2026-11-22', to: null }],
  days,
  decisions: [{ at: '2026-12-10T02:00:00.000Z', kind: 'kcal', applied: true, reason: 'Weight stable (0 kg/week) in fat loss. −200 kcal' }],
  now: { phase: 'deficit_down', since: '2026-11-22', week: 4, maintenanceKcal: 2500, weightAtStartKg: 80.8, weightChangeKg: -0.7, goalReached: false, canReachGoal: true },
  path: [{ phase: 'pre_prep', title: 'Pre-prep', text: '' }, { phase: 'deficit_down', title: 'Fat loss', text: '' }, { phase: 'reverse', title: 'Reverse diet', text: '' }, { phase: 'step_zero', title: 'Step Zero', text: '' }],
  fatigue: { today: ['poor_sleep'], week: 1, limit: 2 },
};
const file = (o: Partial<Progress> = {}) => userFile({ ...base, ...o }, T, { goal: 'lose', stepCap: 8000 });

describe('program', () => {
  it('explains every world of the map and the why, with the engine\'s own numbers', () => {
    const p = program(true);
    for (const w of ['Pre-prep', 'The Grind', 'Reverse Diet', 'Step Zero', 'Lean Bulk', 'Reset', 'Disneyland']) expect(p).toContain(`- ${w}`);
    expect(p).toContain(`${RULES.kcalStep} kcal`);
    expect(p).toContain(`${RULES.waitHoursAfterChange} hours`);
    expect(p).toContain('I like my body now');
  });
  it('without numbers, the calorie amounts become words', () => {
    const p = program(false);
    expect(p).not.toMatch(/\d+ kcal/);
    expect(p).toContain('a little more food');
    expect(p).toContain('- The Grind');
  });
});

describe('userFile', () => {
  it('says where the user is on the map and what they went through', () => {
    const f = file();
    expect(f).toContain('Their road: Pre-prep → The Grind → Reverse Diet → Step Zero → Disneyland.');
    expect(f).toContain('Current world: The Grind (engine phase deficit_down), since 2026-11-22, week 4.');
    expect(f).toContain('Worlds done: Pre-prep 2026-11-01 to 2026-11-22.');
    expect(f).toContain('not said this world\'s goal is reached');
    expect(f).toContain('Optimised maintenance found: 2,500 kcal.');
  });
  it('gives the weight evolution, the targets, the habits and the engine\'s reasons', () => {
    const f = file();
    expect(f).toContain('Weight: last weigh-in 79.8 kg, 7-day average 80.1 kg, trend -0.3 kg a week, -0.7 kg since this world started (from 80.8 kg).');
    expect(f).toMatch(/Weekly average weight, oldest first: \d{4}-\d\d-\d\d [\d.]+ kg/);
    expect(f).toContain('Today\'s targets: 2,300 kcal, 150 g protein');
    expect(f).toContain('Steps: 54,000 this week');
    expect(f).toContain('Training, last 4 weeks:');
    expect(f).toContain('Fatigue signals: 1 in the last 7 days (the engine acts at 2); ticked today: poor sleep.');
    expect(f).toContain('- 2026-12-10 kcal: Weight stable (0 kg/week) in fat loss. −200 kcal');
    expect(f).toContain('8,000 a day needed for the rest of the week');
    expect(file({ kpis: { ...base.kpis, stepsThisWeek: 60000 } })).toContain('the weekly target is already reached');
  });
  it('merges the nightly check when it repeats itself', () => {
    const wait = { at: '2026-12-12T02:00:00.000Z', kind: 'daily_decision', applied: false, reason: 'Waiting 72 h after the last change before judging.' };
    const f = file({ decisions: [wait, wait, wait, base.decisions[0]!] });
    expect(f).toContain('- 2026-12-12 daily_decision (no change) (3 times): Waiting 72 h');
    expect(f.match(/Waiting 72 h/g)).toHaveLength(1);
  });
  it('a user without numbers never gets their weight, calories or the engine\'s reasons', () => {
    const f = file({ showNumbers: false });
    expect(f).not.toMatch(/\d+ kcal/);
    expect(f).not.toMatch(/\d kg/);
    expect(f).toContain('chose not to see numbers');
    expect(f).toContain('Current world: The Grind');
    expect(f).toContain('changed the plan 1 time lately');
  });
  it('the climb back in fat loss, and a goal already reached', () => {
    const f = file({ now: { ...base.now!, phase: 'deficit_up', goalReached: true } });
    expect(f).toContain('The Grind, climbing back to maintenance');
    expect(f).toContain('tonight the next world starts');
  });
  it('before any plan', () => {
    expect(file({ now: null, journey: [], decisions: [] })).toContain('No plan yet');
  });
});
