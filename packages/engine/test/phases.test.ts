import { describe, expect, it } from 'vitest';
import { decide, plannedJourney, weightTrend, type PhaseState, type WeighIn } from '../src';

const NOW = '2027-01-15T22:00:00Z';
const series = (start: number, perDay: number, days = 7): WeighIn[] =>
  Array.from({ length: days }, (_, i) => ({ date: `2027-01-${String(9 + i).padStart(2, '0')}`, kg: start + perDay * i }));
const down = weightTrend(series(80, -0.08), '2027-01-15')!; // −0.56 kg/week
const flat = weightTrend(series(80, 0), '2027-01-15')!;
const up = weightTrend(series(80, 0.06), '2027-01-15')!; // +0.42 kg/week
const base: PhaseState = {
  phase: 'pre_prep', goal: 'lose', kcal: 2250, maintenanceKcal: null, floorKcal: 1771,
  lastChangeAt: '2027-01-10T22:00:00Z', lastKcalDelta: 0, phaseStartedAt: '2027-01-01T00:00:00Z', fatigueSignals: 0, compositionReached: false, fatToleranceReached: false,
};

describe('weight trend', () => {
  it('reads direction from the 7-day slope', () => {
    expect([down.direction, flat.direction, up.direction]).toEqual(['down', 'flat', 'up']);
    expect(down.slopeKgPerWeek).toBeCloseTo(-0.56);
  });
  it('needs 5 weigh-ins in the last 7 days', () => expect(weightTrend(series(80, 0, 4), '2027-01-15')).toBeNull());
  it('ignores weigh-ins older than 7 days', () => expect(weightTrend(series(80, 0), '2027-01-25')).toBeNull());
});

describe('waiting rules', () => {
  it('no decision within 72 h of a change', () => {
    expect(decide({ ...base, lastChangeAt: '2027-01-14T08:00:00Z' }, flat, NOW)).toMatchObject({ kcalDelta: 0, reason: expect.stringContaining('72 h') });
  });
  it('no decision without a trend', () => expect(decide(base, null, NOW).kcalDelta).toBe(0));
});

describe('A. pre-prep', () => {
  it('going down: nothing', () => expect(decide(base, down, NOW).kcalDelta).toBe(0));
  it('stagnating: +200', () => expect(decide(base, flat, NOW).kcalDelta).toBe(200));
  it('going up: one step back is maintenance, then fat loss', () => {
    expect(decide(base, up, NOW)).toMatchObject({ kcalDelta: 0, phase: 'deficit_down', maintenanceKcal: 2050 });
  });
  it('build muscle goes to lean bulk, "not sure" to Step Zero', () => {
    expect(decide({ ...base, goal: 'muscle' }, up, NOW).phase).toBe('lean_bulk');
    expect(decide({ ...base, goal: 'unsure' }, up, NOW).phase).toBe('step_zero');
  });
  it('after an eating-disorder answer: maintenance found, then Step Zero, never a deficit or a bulk', () => {
    for (const goal of ['lose', 'fit', 'muscle'] as const)
      expect(decide({ ...base, goal, noDeficit: true }, up, NOW)).toMatchObject({ kcalDelta: 0, phase: 'step_zero', maintenanceKcal: 2050 });
  });
});

describe('planned journey', () => {
  it('follows the goal', () => {
    // the guide: A → B → C → Step Zero, then the long-term cycle of lean bulks (D) and resets (E)
    expect(plannedJourney('lose').map((j) => j.phase)).toEqual(['pre_prep', 'deficit_down', 'reverse', 'step_zero', 'lean_bulk', 'reset', 'lean_bulk']);
    expect(plannedJourney('fit').map((j) => j.phase)).toEqual(plannedJourney('lose').map((j) => j.phase));
    expect(plannedJourney('muscle').map((j) => j.phase)).toEqual(['pre_prep', 'lean_bulk', 'reset', 'lean_bulk']);
    expect(plannedJourney('unsure').map((j) => j.phase)).toEqual(['pre_prep', 'step_zero', 'lean_bulk', 'reset', 'lean_bulk']);
  });
  it('no deficit after an eating-disorder answer, and no numbers in the words', () => {
    const j = plannedJourney('lose', true);
    expect(j.map((x) => x.phase)).toEqual(['pre_prep', 'step_zero']);
    expect(j.map((x) => x.text).join(' ')).not.toMatch(/kcal|\d/);
  });
});

describe('B1. deficit, descending', () => {
  const s = { ...base, phase: 'deficit_down' as const, maintenanceKcal: 2450 };
  it('going down: nothing', () => expect(decide(s, down, NOW).kcalDelta).toBe(0));
  it('stagnating: −200', () => expect(decide(s, flat, NOW).kcalDelta).toBe(-200));
  it('never under the floor', () => {
    const d = decide({ ...s, kcal: 1900 }, flat, NOW);
    expect(d.kcalDelta).toBe(0);
    expect(d.reason).toContain('safe minimum');
  });
  it('strong fatigue: climb back (B2)', () => expect(decide({ ...s, fatigueSignals: 2 }, flat, NOW).phase).toBe('deficit_up'));
  it('one fatigue signal alone: keep descending', () => expect(decide({ ...s, fatigueSignals: 1 }, flat, NOW).kcalDelta).toBe(-200));
  it('still flat after the last −200: climb back (B2)', () => {
    expect(decide({ ...s, lastKcalDelta: -200 }, flat, NOW)).toMatchObject({ kcalDelta: 0, phase: 'deficit_up' });
  });
  it('going down again after a −200, then flat later: cut again', () => expect(decide({ ...s, lastKcalDelta: 0 }, flat, NOW).kcalDelta).toBe(-200));
  it('body reached: reverse diet', () => expect(decide({ ...s, compositionReached: true }, flat, NOW).phase).toBe('reverse'));
});

describe('B2. deficit, climbing back', () => {
  const s = { ...base, phase: 'deficit_up' as const, maintenanceKcal: 2450, kcal: 2050 };
  it('going down: nothing', () => expect(decide(s, down, NOW).kcalDelta).toBe(0));
  it('stagnating: +200', () => expect(decide(s, flat, NOW).kcalDelta).toBe(200));
  it('back at maintenance: restart B1 at maintenance − 200', () => {
    expect(decide({ ...s, kcal: 2450 }, flat, NOW)).toMatchObject({ phase: 'deficit_down', kcalDelta: -200 });
  });
  it('going up before the old maintenance: new maintenance one step back, restart B1', () => {
    expect(decide(s, up, NOW)).toMatchObject({ phase: 'deficit_down', kcalDelta: -200, maintenanceKcal: 1850 });
  });
});

describe('C. reverse diet', () => {
  const s = { ...base, phase: 'reverse' as const, maintenanceKcal: 2450, kcal: 2050 };
  it('going down: +200', () => expect(decide(s, down, NOW).kcalDelta).toBe(200));
  it('stable right after entering: nothing to change', () => expect(decide(s, flat, NOW)).toMatchObject({ kcalDelta: 0, phase: 'reverse' }));
  it('no longer going down after a +200: Step Zero, at these calories', () => {
    expect(decide({ ...s, lastKcalDelta: 200 }, flat, NOW)).toMatchObject({ kcalDelta: 0, phase: 'step_zero', maintenanceKcal: 2050 });
  });
  it('the reverse diet that closes a reset goes on to the next lean bulk (the cycle), at the maintenance it found', () => {
    expect(decide({ ...s, lastKcalDelta: 200, previousPhase: 'reset' }, flat, NOW)).toMatchObject({ kcalDelta: 0, phase: 'lean_bulk', maintenanceKcal: 2050 });
    expect(decide({ ...s, lastKcalDelta: 200, previousPhase: 'deficit_down' }, flat, NOW).phase).toBe('step_zero');
  });
});

describe('Step Zero', () => {
  const s = { ...base, phase: 'step_zero' as const, maintenanceKcal: 2450, kcal: 2450 };
  it('stays until the user wants to build, whatever the scale says', () => {
    for (const t of [down, flat, up]) expect(decide(s, t, NOW)).toMatchObject({ kcalDelta: 0, phase: 'step_zero' });
  });
  it('"I\'m ready to build": lean bulk, at once (no 72 h wait)', () => {
    expect(decide({ ...s, compositionReached: true, lastChangeAt: '2027-01-15T08:00:00Z' }, null, NOW)).toMatchObject({ phase: 'lean_bulk', maintenanceKcal: 2450 });
  });
  it('after an eating-disorder answer, never: no bulk-and-reset cycle', () => {
    expect(decide({ ...s, compositionReached: true, noDeficit: true }, flat, NOW).phase).toBe('step_zero');
  });
});

describe('D. lean bulk', () => {
  const s = { ...base, phase: 'lean_bulk' as const, maintenanceKcal: 2450, kcal: 2550 };
  it('going down: +200', () => expect(decide(s, down, NOW).kcalDelta).toBe(200));
  it('stagnating: keep', () => expect(decide(s, flat, NOW).kcalDelta).toBe(0));
  it('any deficit fatigue signal: +200', () => expect(decide({ ...s, fatigueSignals: 1 }, up, NOW).kcalDelta).toBe(200));
  it('fat tolerance reached: reset', () => expect(decide({ ...s, fatToleranceReached: true }, up, NOW).phase).toBe('reset'));
});

describe('E. reset', () => {
  const s = { ...base, phase: 'reset' as const, maintenanceKcal: 2450 };
  it('works like a deficit: stagnating −200', () => expect(decide(s, flat, NOW).kcalDelta).toBe(-200));
  it('after 4 weeks of deficit: reverse diet (4–6 weeks in total)', () => {
    expect(decide({ ...s, phaseStartedAt: '2026-12-17T00:00:00Z' }, flat, NOW).phase).toBe('reverse');
    expect(decide({ ...s, phaseStartedAt: '2026-12-20T00:00:00Z' }, flat, NOW).phase).toBe('reset');
  });
  it('body back before that: reverse diet', () => expect(decide({ ...s, compositionReached: true }, flat, NOW).phase).toBe('reverse'));
});
