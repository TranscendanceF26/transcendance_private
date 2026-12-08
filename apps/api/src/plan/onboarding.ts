// Owned by plan. Onboarding answers → the first profile, phase, targets and weigh-in. Pure: the service and the seed use it.
import type { OnboardingInput } from '@stepzero/contracts';
import { initialStepCap, kcalFloor, macrosFor, startingKcal, type Body } from '@stepzero/engine';

export function bodyOf(p: { sex: 'm' | 'f'; birthYear: number; heightCm: number }, weightKg: number, today: string): Body {
  return { sex: p.sex, age: Number(today.slice(0, 4)) - p.birthYear, heightCm: p.heightCm, weightKg };
}

export function onboardingRecords(userId: string, a: OnboardingInput, today: string) {
  const body = bodyOf(a, a.weightKg, today);
  const kcal = startingKcal(body, a.usualSteps, a.job);
  const floorKcal = kcalFloor(body);
  const m = macrosFor(a.weightKg, Math.max(kcal, floorKcal), a.goal);
  const stepCap = initialStepCap(a.usualSteps);
  const { weightKg: _w, ...rest } = a;
  return {
    profile: { userId, ...rest, stepCap },
    weighIn: { userId, date: new Date(`${today}T00:00:00Z`), weightKg: a.weightKg },
    phase: { userId, phase: 'pre_prep' as const },
    target: { userId, ...m, floorKcal, kcalDelta: 0, reason: `Starting point: ${m.kcal} kcal (your BMR × your activity). Pre-prep raises it until your weight stops going down.` },
    decision: { userId, kind: 'onboarding', after: { kcal: m.kcal, stepCap, phase: 'pre_prep' }, reason: `Plan created: pre-prep at ${m.kcal} kcal, ${stepCap.toLocaleString('en-GB')} steps a day on average.` },
  };
}
