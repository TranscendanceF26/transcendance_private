// Owned by plan. The onboarding answers as the screens hold them (docs/prototype/onboarding.html), their checks, and
// the API input they become. Pure: no React, unit-tested in answers.test.ts.
import type { AVOID, DINNER_STYLES, FLAVOURS, MUSCLES, OnboardingAnswers, PAINS, PROTEINS } from '@stepzero/contracts';

type Thumb = 1 | -1;
export type Thumbs<K extends string> = Partial<Record<K, Thumb>>;

export interface Answers {
  goal: 'lose' | 'muscle' | 'fit' | 'unsure' | null;
  sex: 'f' | 'm' | null;
  age: number; heightCm: number; weightKg: number;
  steps: number; job: 'desk' | 'stand' | 'phys' | null; sleepH: number;
  experience: 0 | 1 | 2 | 3 | null; place: 'full' | 'basic' | 'home' | null;
  days: number[]; sessionMin: 30 | 45 | 60 | 75;
  priorities: (typeof MUSCLES)[number][]; pain: (typeof PAINS)[number][]; noPain: boolean;
  meals: 1 | 2 | 3;
  diet: 'omnivore' | 'pescatarian' | 'vegetarian' | 'vegan' | 'halal' | null;
  avoid: (typeof AVOID)[number][]; avoidNothing: boolean;
  proteins: Thumbs<(typeof PROTEINS)[number]>; dinners: Thumbs<(typeof DINNER_STYLES)[number]>; flavours: Thumbs<(typeof FLAVOURS)[number]>;
  cookMin: 15 | 30 | 45; batchCook: boolean | null;
  adults: number; kids: number; budget: number; shop: 'drive' | 'delivery' | 'self' | null;
  adult: boolean; medical: 'no' | 'yes' | null; ed: 'no' | 'yes' | 'skip' | null; edAck: boolean; consent: boolean; terms: boolean;
}

export const DEFAULTS: Answers = {
  goal: null, sex: null, age: 28, heightCm: 175, weightKg: 76, steps: 6000, job: null, sleepH: 7,
  experience: null, place: null, days: [0, 1, 3, 4], sessionMin: 60, priorities: [], pain: [], noPain: false,
  meals: 2, diet: null, avoid: [], avoidNothing: false, proteins: {}, dinners: {}, flavours: {},
  cookMin: 30, batchCook: null, adults: 1, kids: 0, budget: 80, shop: null,
  adult: false, medical: null, ed: null, edAck: false, consent: false, terms: false,
};

/** Proteins the diet already excludes are not asked. */
export function proteinsFor(diet: Answers['diet']): (typeof PROTEINS)[number][] {
  const all = ['beef', 'chicken', 'fish', 'eggs', 'tofu', 'lentils'] as const;
  const out: Record<string, string[]> = { pescatarian: ['beef', 'chicken'], vegetarian: ['beef', 'chicken', 'fish'], vegan: ['beef', 'chicken', 'fish', 'eggs'] };
  return all.filter((p) => !(out[diet ?? ''] ?? []).includes(p));
}

/** Each question's check: the message shown under it, or '' when the answer can go to the next screen. */
export const checks = {
  goal: (a: Answers) => (a.goal ? '' : 'Choose one goal to continue.'),
  body: (a: Answers) => (!a.sex ? 'Choose the calorie formula: woman or man.' : ''),
  day: (a: Answers) => (a.job ? '' : 'Choose what your job looks like.'),
  experience: (a: Answers) => (a.experience !== null ? '' : 'Choose one.'),
  place: (a: Answers) => (a.place ? '' : 'Choose where you train.'),
  days: (a: Answers) => (a.days.length < 2 ? 'Choose at least 2 days.' : a.days.length > 6 ? 'Keep at least one rest day.' : ''),
  diet: (a: Answers) => (a.diet ? '' : 'Choose one.'),
  cooking: (a: Answers) => (a.batchCook !== null ? '' : 'Choose how you like to cook.'),
  shopping: (a: Answers) => (a.shop ? '' : 'Choose where you shop.'),
  health: (a: Answers) =>
    !a.adult ? 'Stepzero is for adults: confirm you are 18 or older.'
      : !a.medical || !a.ed ? 'Answer both health questions.'
        : a.ed === 'yes' && !a.edAck ? 'Tick the box to confirm you understand.'
        : !a.consent ? 'We need your consent to use your health data.'
          : !a.terms ? 'Accept the Terms and the Privacy Policy.' : '',
} satisfies Record<string, (a: Answers) => string>;

const keepThumbs = <K extends string>(t: Thumbs<K>, allowed?: readonly K[]) =>
  Object.fromEntries(Object.entries(t).filter(([k, v]) => (v === 1 || v === -1) && (!allowed || allowed.includes(k as K)))) as Thumbs<K>;

/** The API input. Throws if a required answer is missing (the screens check before). */
export function toInput(a: Answers, year: number): OnboardingAnswers {
  const need = <T,>(v: T | null, what: string): T => {
    if (v === null) throw new Error(`Missing answer: ${what}`);
    return v;
  };
  return {
    goal: need(a.goal, 'goal'), sex: need(a.sex, 'sex'), birthYear: year - a.age, heightCm: Math.round(a.heightCm), weightKg: a.weightKg,
    usualSteps: a.steps, job: need(a.job, 'job'), sleepH: a.sleepH,
    experience: need(a.experience, 'experience'), place: need(a.place, 'place'), trainingDays: [...a.days].sort((x, y) => x - y), sessionMin: a.sessionMin,
    priorities: a.priorities.slice(0, 3), pain: a.noPain ? [] : a.pain,
    mealsPerDay: a.meals, diet: need(a.diet, 'diet'), avoid: a.avoidNothing ? [] : a.avoid,
    proteins: keepThumbs(a.proteins, proteinsFor(a.diet)), dinners: keepThumbs(a.dinners), flavours: keepThumbs(a.flavours),
    maxMinutes: a.cookMin === 45 ? 60 : a.cookMin, batchCook: need(a.batchCook, 'batch cooking'),
    adults: a.adults, kids: a.kids, weeklyBudgetEur: a.budget, shop: need(a.shop, 'shop'), store: a.shop === 'drive' ? 'Carrefour Drive' : null,
    health: {
      adult: a.adult as true, medicalCondition: need(a.medical, 'medical condition') === 'yes', eatingDisorder: need(a.ed, 'eating disorder'),
      consent: a.consent as true, terms: a.terms as true,
    },
  };
}

/** Saved answers from an older version of the screens: keep only what still fits. */
export function restore(saved: unknown): Answers {
  const defaults = DEFAULTS as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = { ...defaults };
  if (saved && typeof saved === 'object')
    for (const [k, v] of Object.entries(saved)) {
      if (!(k in defaults) || v === undefined) continue;
      const d = defaults[k];
      if (d === null || typeof v === typeof d) out[k] = v;
    }
  return out as unknown as Answers;
}

export const stepsHint = (n: number) => (n < 5000 ? 'Mostly sitting' : n < 8000 ? 'A bit of walking' : n < 12000 ? 'Active' : 'Very active');
