import { describe, expect, it } from 'vitest';
import { journeyTiles, parseKg, parseSteps, signed, span, withoutNumbers } from './format';

const path = [
  { phase: 'pre_prep', title: 'Pre-prep', text: '' },
  { phase: 'deficit_down', title: 'Fat loss', text: '' },
  { phase: 'reverse', title: 'Reverse diet', text: '' },
  { phase: 'step_zero', title: 'Step Zero', text: '' },
];

describe('journeyTiles', () => {
  it('marks the lived phases past, the open one now, and folds "climbing back" into fat loss', () => {
    const t = journeyTiles(path, [
      { phase: 'pre_prep', from: '2026-10-01', to: '2026-10-22' },
      { phase: 'deficit_down', from: '2026-10-22', to: '2026-11-20' },
      { phase: 'deficit_up', from: '2026-11-20', to: '2026-11-30' },
      { phase: 'deficit_down', from: '2026-11-30', to: null },
    ]);
    expect(t.map((x) => x.state)).toEqual(['past', 'now', 'next', 'next']);
    expect(t[1]).toMatchObject({ from: '2026-10-22', to: null });
  });

  it('a phase off the plan gets its own tile; a repeated phase matches the next tile', () => {
    const muscle = [
      { phase: 'pre_prep', title: 'Pre-prep', text: '' },
      { phase: 'lean_bulk', title: 'Lean bulk', text: '' },
      { phase: 'reset', title: 'Reset', text: '' },
      { phase: 'lean_bulk', title: 'Repeat', text: '' },
    ];
    const t = journeyTiles(muscle, [
      { phase: 'pre_prep', from: '2026-01-01', to: '2026-01-20' },
      { phase: 'lean_bulk', from: '2026-01-20', to: '2026-07-01' },
      { phase: 'reset', from: '2026-07-01', to: '2026-08-10' },
      { phase: 'reverse', from: '2026-08-10', to: '2026-09-10' },
      { phase: 'lean_bulk', from: '2026-09-10', to: null },
    ]);
    expect(t.map((x) => `${x.title}:${x.state}`)).toEqual(['Pre-prep:past', 'Lean bulk:past', 'Reset:past', 'Reverse diet:past', 'Repeat:now']);
  });

  it('nothing lived yet: every tile is next', () => {
    expect(journeyTiles(path, []).every((x) => x.state === 'next')).toBe(true);
  });
});

describe('inputs and numbers', () => {
  it('reads steps and kilograms the way people type them', () => {
    expect(parseSteps('8 500')).toBe(8500);
    expect(parseSteps('8,500')).toBe(8500);
    expect(parseSteps('abc')).toBeNull();
    expect(parseSteps('200000')).toBeNull();
    expect(parseKg('78,4')).toBe(78.4);
    expect(parseKg('12')).toBeNull();
    expect(parseKg('')).toBeNull();
  });
  it('signs and spans', () => {
    expect(signed(-1.5, ' kg')).toBe('−1.5 kg');
    expect(signed(0.4)).toBe('+0.4');
    expect(span(1)).toBe('1 day');
    expect(span(21)).toBe('3 weeks');
  });
});

describe('withoutNumbers', () => {
  it('takes the calories out of a reason and keeps the sense', () => {
    expect(withoutNumbers('Weight flat (0 kg/week) in pre-prep. Looking for your highest maintenance: +200 kcal (carbs +50 g).'))
      .toBe('Weight flat (0 kg/week) in pre-prep. Looking for your highest maintenance: a little more food.');
    expect(withoutNumbers('Weight going up. Maintenance found at 2250 kcal: Step Zero starts at 2250 kcal.')).toBe('Weight going up. Maintenance found: Step Zero starts.');
    expect(withoutNumbers('Not applied: it would go under your safe minimum (1500 kcal).')).toBe('Not applied: it would go under your safe minimum.');
  });
});
