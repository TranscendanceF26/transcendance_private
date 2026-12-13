import { describe, expect, it } from 'vitest';
import type { Progress } from '@stepzero/contracts';
import { fatigueLine, goalStrip } from './checkin';

const now = (phase: string, o: Partial<NonNullable<Progress['now']>> = {}): Progress['now'] =>
  ({ phase, since: '2026-11-28', week: 3, maintenanceKcal: 2450, weightAtStartKg: 80, weightChangeKg: -1, goalReached: false,
    canReachGoal: ['deficit_down', 'deficit_up', 'reset', 'lean_bulk'].includes(phase), ...o }) as Progress['now'];
const p = (phase: string | null, fatigue: Partial<Progress['fatigue']> = {}, o: Partial<NonNullable<Progress['now']>> = {}) =>
  ({ now: phase ? now(phase, o) : null, fatigue: { today: [], week: 0, limit: null, ...fatigue } }) as unknown as Progress;

describe('fatigueLine', () => {
  it('is hidden when the phase does not use the self-check', () => {
    for (const ph of ['pre_prep', 'deficit_up', 'reverse', 'step_zero', 'reset']) expect(fatigueLine(p(ph))).toBeNull();
    expect(fatigueLine(p(null))).toBeNull();
  });
  it('fat loss: counts the week and names the limit', () => {
    expect(fatigueLine(p('deficit_down', { week: 1, limit: 2 }))).toEqual({ warn: false, text: '1 signal in the last 7 days. 2 or more: you climb back to maintenance before going again.' });
    expect(fatigueLine(p('deficit_down', { week: 0, limit: 2 }))!.text).toMatch(/^0 signals/);
  });
  it('fat loss: warns once the limit is reached', () => {
    expect(fatigueLine(p('deficit_down', { week: 2, limit: 2 }))).toEqual({ warn: true, text: '2 signals in the last 7 days. At the next check you climb back to maintenance before going again.' });
  });
  it('lean bulk: any signal means a little more food', () => {
    expect(fatigueLine(p('lean_bulk', { week: 0, limit: 1 }))).toEqual({ warn: false, text: '0 signals in the last 7 days. Any signal means you eat a little more.' });
    expect(fatigueLine(p('lean_bulk', { week: 1, limit: 1 }))).toEqual({ warn: true, text: '1 signal in the last 7 days. At the next check you eat a little more.' });
  });
});

describe('goalStrip', () => {
  it('is hidden in the worlds that end on their own', () => {
    for (const ph of ['pre_prep', 'reverse', 'step_zero']) expect(goalStrip(p(ph))).toBeNull();
    expect(goalStrip(p(null))).toBeNull();
  });
  it('fat loss, going down or climbing back: The Grind, then the reverse diet', () => {
    for (const ph of ['deficit_down', 'deficit_up']) {
      const g = goalStrip(p(ph))!;
      expect(g.title).toBe('Clear The Grind?');
      expect(g.ask).toBe('I like my body now');
      expect(g.done).toBe('Noted. Tonight the reverse diet starts, to keep the fat off.');
      expect(g.reached).toBe(false);
    }
  });
  it('lean bulk: enough fat gained, then the reset', () => {
    const g = goalStrip(p('lean_bulk', {}, { goalReached: true }))!;
    expect(g).toMatchObject({ title: 'Clear Lean Bulk?', ask: "That's enough fat gained", done: 'Noted. Tonight the reset starts: 4–6 weeks to remove it.', reached: true });
  });
  it('reset: back to the body you like', () => {
    expect(goalStrip(p('reset'))).toMatchObject({ title: 'Clear Reset?', ask: "I'm back to the body I like" });
  });
});
