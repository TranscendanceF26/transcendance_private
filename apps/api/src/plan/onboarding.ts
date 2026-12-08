// Owned by plan. Onboarding answers → the first profile, phase, targets, weigh-in and context notes. Pure: the service
// and the seed use it.
import type { OnboardingInput } from '@stepzero/contracts';
import { INGREDIENTS, initialStepCap, kcalFloor, macrosFor, startingKcal, type Body, type Ingredient } from '@stepzero/engine';

export function bodyOf(p: { sex: 'm' | 'f'; birthYear: number; heightCm: number }, weightKg: number, today: string): Body {
  return { sex: p.sex, age: Number(today.slice(0, 4)) - p.birthYear, heightCm: p.heightCm, weightKg };
}

/** "Anything to avoid" tiles → allergen names as the catalog and Open Food Facts write them. */
const AVOID_ALLERGENS: Record<string, string[]> = {
  gluten: ['Gluten'], milk: ['Milk'], eggs: ['Eggs'], fish: ['Fish'], shellfish: ['Crustaceans', 'Molluscs'], nuts: ['Nuts'], peanuts: ['Peanuts'], pork: [],
};
/** A thumbs-down protein (or pork) → the catalog products it means. */
const FAMILY: Record<string, (i: Ingredient) => boolean> = {
  beef: (i) => /beef/i.test(i.name),
  chicken: (i) => /chicken/i.test(i.name),
  fish: (i) => i.animal === 'fish',
  eggs: (i) => i.id === 'eggs',
  tofu: (i) => /tofu/i.test(i.name),
  lentils: (i) => i.kind === 'protein' && /lentil|bean|chickpea/i.test(i.name),
  pork: (i) => /pork|\bham\b|bacon|lardon|chorizo/i.test(i.name),
};
export const familyIds = (family: string) => INGREDIENTS.filter(FAMILY[family] ?? (() => false)).map((i) => i.id);
const uniq = <T,>(xs: T[]) => [...new Set(xs)];
const rated = (r: Partial<Record<string, 1 | -1>>, v: 1 | -1) => Object.entries(r).filter(([, x]) => x === v).map(([k]) => k);

export function onboardingRecords(userId: string, a: OnboardingInput, today: string) {
  const body = bodyOf(a, a.weightKg, today);
  const kcal = startingKcal(body, a.usualSteps, a.job);
  const floorKcal = kcalFloor(body);
  const m = macrosFor(a.weightKg, Math.max(kcal, floorKcal), a.goal);
  const stepCap = initialStepCap(a.usualSteps);
  const noNumbers = a.health.eatingDisorder === 'yes';

  const allergens = uniq([...a.allergens, ...a.avoid.flatMap((x) => AVOID_ALLERGENS[x] ?? [])]);
  const dislikes = uniq([...a.dislikes, ...rated(a.proteins, -1).flatMap(familyIds), ...(a.avoid.includes('pork') ? familyIds('pork') : [])]);

  // What the engine can't use as a rule yet goes to the context Claude reads (meal brief, coach).
  const notes: { userId: string; source: string; type: string; text: string; payload: object }[] = [];
  const likes = [...rated(a.proteins, 1), ...rated(a.dinners, 1), ...rated(a.flavours, 1)];
  const nope = [...rated(a.proteins, -1), ...rated(a.dinners, -1), ...rated(a.flavours, -1)];
  if (likes.length || nope.length)
    notes.push({ userId, source: 'onboarding', type: 'meal_feedback', payload: { proteins: a.proteins, dinners: a.dinners, flavours: a.flavours },
      text: [likes.length ? `Likes: ${likes.join(', ')}.` : '', nope.length ? `Doesn't want: ${nope.join(', ')}.` : ''].filter(Boolean).join(' ') });
  if (!a.batchCook) notes.push({ userId, source: 'onboarding', type: 'meal_feedback', payload: { batchCook: false }, text: 'Prefers a fresh recipe every meal (no cook once, eat twice).' });
  if (a.pain.length) notes.push({ userId, source: 'onboarding', type: 'injury', payload: { pain: a.pain }, text: `Pain or injury: ${a.pain.join(', ')}. Replace exercises that load these areas.` });

  const { weightKg: _w, avoid: _a, proteins: _p, dinners: _d, flavours: _f, health, allergens: _al, dislikes: _di, ...rest } = a;
  return {
    profile: { userId, ...rest, allergens, dislikes, stepCap, medicalCondition: health.medicalCondition, noNumbers, healthConsentAt: new Date() },
    weighIn: { userId, date: new Date(`${today}T00:00:00Z`), weightKg: a.weightKg },
    phase: { userId, phase: 'pre_prep' as const },
    target: {
      userId, ...m, floorKcal, kcalDelta: 0,
      reason: noNumbers
        ? 'Starting point: your meals are portioned for your maintenance. Your plan has no deficit phase.'
        : `Starting point: ${m.kcal} kcal (your BMR × your activity). Pre-prep raises it until your weight stops going down.`,
    },
    decision: {
      userId, kind: 'onboarding', after: { kcal: m.kcal, stepCap, phase: 'pre_prep' },
      reason: noNumbers ? 'Plan created: pre-prep, then Step Zero (no deficit).' : `Plan created: pre-prep at ${m.kcal} kcal, ${stepCap.toLocaleString('en-GB')} steps a day on average.`,
    },
    notes,
  };
}
