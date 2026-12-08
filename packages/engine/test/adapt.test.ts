import { describe, expect, it } from 'vitest';
import { adaptSession, sessionMinutes, type CatalogExercise, type Session } from '../src';

const ex = (id: string, muscle: string | null, compound: boolean, areas: string[] = [], home = false): CatalogExercise => ({ id, name: id, muscle, compound, home, areas });
const squat = ex('squat', 'Quads', true, ['knee', 'lower_back']), press = ex('leg-press', 'Quads', false, ['knee']), hipThrust = ex('hip-thrust', 'Glutes', true, ['lower_back']);
const legExt = ex('leg-extension', 'Quads', false, ['knee']), curl = ex('leg-curl', 'Hamstrings', false), calf = ex('calf-raise', 'Calves', false), crunch = ex('crunch', 'Abs', false);
const sissy = ex('belt-squat', 'Quads', true, []);
const catalog = [squat, press, hipThrust, legExt, curl, calf, crunch, sissy];
const legs: Session = {
  type: 'gym', rounds: null,
  items: [squat, hipThrust, curl, legExt, calf, crunch].map((e) => ({ exercise: e, sets: 3, restS: e.compound ? 180 : 90, workS: null })),
};
const ids = (s: Session) => s.items.map((i) => i.exercise.id);

describe('adapting a session', () => {
  it('estimates minutes from sets and rests (gym) or rounds (no-excuse)', () => {
    expect(sessionMinutes(legs)).toBe(Math.round((6 * 220 + 12 * 130) / 60) + 5);
    expect(sessionMinutes({ type: 'no_excuse', rounds: 4, items: [{ exercise: ex('a', null, true, [], true), sets: null, restS: 15, workS: 45 }] })).toBe(4 + 5 + 5);
  });
  it('knee pain: swaps for a same-muscle exercise that spares the knee, or removes it', () => {
    const { session, changes } = adaptSession(legs, catalog, { pain: ['knee'], priorities: [], sessionMin: 90 });
    expect(ids(session)).toEqual(['belt-squat', 'hip-thrust', 'leg-curl', 'calf-raise', 'crunch']);
    expect(changes).toContain('belt-squat replaces squat (easier on your knee).');
    expect(changes).toContain('leg-extension removed: it loads a painful area.');
  });
  it('back pain maps to the lower back', () => {
    expect(ids(adaptSession(legs, catalog, { pain: ['back'], priorities: [], sessionMin: 90 }).session)).not.toContain('hip-thrust');
  });
  it('priority muscles get one more set, never more than 5', () => {
    const s = adaptSession({ ...legs, items: legs.items.map((i) => (i.exercise.id === 'calf-raise' ? { ...i, sets: 5 } : i)) }, catalog, { pain: [], priorities: ['glutes', 'calves'], sessionMin: 90 }).session;
    expect(s.items.find((i) => i.exercise.id === 'hip-thrust')!.sets).toBe(4);
    expect(s.items.find((i) => i.exercise.id === 'calf-raise')!.sets).toBe(5);
  });
  it('a short session drops isolation work from the end first, keeps priorities and compounds', () => {
    const { session } = adaptSession(legs, catalog, { pain: [], priorities: ['abs'], sessionMin: 45 });
    expect(sessionMinutes(session)).toBeLessThanOrEqual(45);
    expect(ids(session)).toContain('squat');
    expect(ids(session)).toContain('crunch');
    expect(ids(session)).not.toContain('calf-raise');
  });
  it('a no-excuse session loses rounds, never below 2', () => {
    const home: Session = { type: 'no_excuse', rounds: 4, items: [1, 2, 3, 4, 5].map((k) => ({ exercise: ex(`h${k}`, null, true, [], true), sets: null, restS: 20, workS: 40 })) };
    expect(adaptSession(home, [], { pain: [], priorities: [], sessionMin: 30 }).session.rounds).toBe(4);
    const r = adaptSession(home, [], { pain: [], priorities: [], sessionMin: 15 });
    expect(r.session.rounds).toBe(2);
    expect(r.changes).toEqual(['2 rounds to fit 15 minutes.']);
  });
});
