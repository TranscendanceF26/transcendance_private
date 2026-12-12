import { describe, expect, it } from 'vitest';
import { onboardingInput } from '@stepzero/contracts';
import { checks, DEFAULTS, proteinsFor, restore, toInput, type Answers } from './answers';
import { QUESTIONS } from './questions';

const filled: Answers = {
  ...DEFAULTS, goal: 'lose', sex: 'f', age: 31, heightCm: 168, weightKg: 70.5, job: 'stand', experience: 1, place: 'basic',
  diet: 'vegetarian', avoid: ['gluten'], proteins: { beef: -1, eggs: 1, tofu: -1 }, dinners: { curry: 1 }, cookMin: 45, batchCook: true,
  shop: 'drive', adult: true, medical: 'no', ed: 'skip', consent: true, terms: true,
};

describe('onboarding answers → API input', () => {
  it('a full set of answers is accepted by the API contract', () => {
    const input = toInput(filled, 2026);
    expect(onboardingInput.safeParse(input).success).toBe(true);
    expect(input).toMatchObject({ birthYear: 1995, maxMinutes: 60, store: 'Carrefour Drive', trainingDays: [0, 1, 3, 4], health: { eatingDisorder: 'skip', medicalCondition: false } });
  });
  it('drops thumbs on proteins the diet already excludes', () => {
    expect(toInput(filled, 2026).proteins).toEqual({ eggs: 1, tofu: -1 });
    expect(proteinsFor('vegan')).toEqual(['tofu', 'lentils']);
  });
  it('"Nothing" and "No pain" clear the picks', () => {
    const i = toInput({ ...filled, avoid: ['milk'], avoidNothing: true, pain: ['knee'], noPain: true }, 2026);
    expect(i.avoid).toEqual([]);
    expect(i.pain).toEqual([]);
  });
  it('refuses to build an input with a required answer missing', () => {
    expect(() => toInput({ ...filled, goal: null }, 2026)).toThrow('goal');
  });
});

describe('question checks', () => {
  it('ask for what the prototype asks', () => {
    expect(checks.days({ ...DEFAULTS, days: [2] })).toBe('Choose at least 2 days.');
    expect(checks.days({ ...DEFAULTS, days: [0, 1, 2, 3, 4, 5, 6] })).toBe('Keep at least one rest day.');
    expect(checks.health({ ...filled, adult: false })).toContain('18 or older');
    expect(checks.health({ ...filled, ed: null })).toBe('Answer both health questions.');
    expect(checks.health({ ...filled, consent: false })).toContain('consent');
    // "yes" to the eating-disorder question: same program, but the person must confirm they understand
    expect(checks.health({ ...filled, ed: 'yes', edAck: false })).toBe('Tick the box to confirm you understand.');
    expect(checks.health({ ...filled, ed: 'yes', edAck: true })).toBe('');
    expect(checks.health({ ...filled, ed: 'no', edAck: false })).toBe('');
    expect(checks.health(filled)).toBe('');
  });
  it('every question passes its check once answered', () => {
    expect(QUESTIONS).toHaveLength(17);
    for (const q of QUESTIONS) expect(q.check?.(filled) ?? '', q.title).toBe('');
  });
});

describe('saved answers', () => {
  it('keep what still fits and drop the rest', () => {
    const a = restore({ goal: 'muscle', age: 'old', unknown: 1, days: [1, 2] });
    expect(a.goal).toBe('muscle');
    expect(a.age).toBe(DEFAULTS.age);
    expect(a.days).toEqual([1, 2]);
    expect('unknown' in a).toBe(false);
    expect(restore(null)).toEqual(DEFAULTS);
  });
});
