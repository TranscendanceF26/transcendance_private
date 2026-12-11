// Seeds what every pillar needs locally: the dev user (DEV_USER_ID in .env), plan's fallback food catalog (real Carrefour products) and recipe templates
// (from packages/engine/src/catalog.ts), the exercises and workout programs (from the prototype), and a dev profile.
// Safe to run again: everything is an upsert.
import { config } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { onboardingInput } from '@stepzero/contracts';
import { INGREDIENTS, TEMPLATES } from '@stepzero/engine';
import { PrismaClient } from '../src/generated/prisma/client';
import { onboardingRecords } from '../src/plan/onboarding';
import training from './catalog/training.json';

config({ path: ['.env', '../../.env'], quiet: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const id = process.env.DEV_USER_ID ?? '00000000-0000-4000-8000-000000000001';

/** Body areas an exercise loads, for the injury check. DEFAULT: by name, to be reviewed by the team. */
function areasOf(name: string): string[] {
  const n = name.toLowerCase(), a = new Set<string>();
  if (/squat|lunge|leg press|leg extension|split|step-up|jump/.test(n)) a.add('knee');
  if (/deadlift|row|squat|good morning|hip thrust/.test(n)) a.add('lower_back');
  if (/press|push-up|dip|raise|pull-up|pulldown|fly|pec deck/.test(n) && !/leg press/.test(n)) a.add('shoulder');
  if (/curl|extension|push-up|dip/.test(n) && !/leg/.test(n)) a.add('elbow');
  if (/push-up|plank|burpee/.test(n)) a.add('wrist');
  if (/hip thrust|lunge|split|deadlift|bridge/.test(n)) a.add('hip');
  return [...a];
}

interface TemplateRow { order: number; exerciseId: string; sets?: number; repsMin?: number; repsMax?: number; loadKg?: number | null; loadNote?: string; restS: number; rir?: number; workS?: number }

async function main() {
  await prisma.user.upsert({ where: { id }, update: {}, create: { id, email: 'dev@stepzero.local', displayName: 'Hugo' } });

  for (const i of INGREDIENTS) {
    const data = {
      ean: i.ean ?? null, name: i.name, brand: i.brand ?? null, label: i.label ?? i.name.toLowerCase(), noun: i.noun ?? null, kind: i.kind ?? 'veg',
      animal: i.animal ?? null, allergens: i.allergens ?? [], kcal: i.kcal, proteinG: i.proteinG, fatG: i.fatG, carbsG: i.carbsG, fibreG: i.fibreG ?? null,
      nutritionSource: i.nutritionSource ?? 'reference', source: 'catalog', packaging: i.packaging ?? null, packG: i.packG, packEur: i.packEur,
      priceAt: new Date('2026-12-08'), pantry: i.pantry ?? false, cook: i.cook ?? null,
    };
    await prisma.ingredient.upsert({ where: { id: i.id }, update: data, create: { id: i.id, ...data } });
  }
  for (const t of TEMPLATES) {
    const data = { meal: t.meal, name: t.name, subtitle: t.subtitle, minutes: t.minutes, difficulty: t.difficulty, slots: t.slots as object[], fixed: t.fixed as object[], steps: t.steps, utensils: t.utensils };
    await prisma.recipeTemplate.upsert({ where: { id: t.id }, update: data, create: { id: t.id, ...data } });
  }

  for (const e of training.exercises as { id: string; name: string; muscle: string | null; compound: boolean; home: boolean; cue?: string }[]) {
    const data = { name: e.name, muscle: e.muscle, compound: e.compound, home: e.home, areas: areasOf(e.name), cue: e.cue ?? null };
    await prisma.exercise.upsert({ where: { id: e.id }, update: data, create: { id: e.id, ...data } });
  }
  // Demo clips (apps/web/public/video). DEFAULT: one clip per movement, shared by its left/right and gym/home variants.
  // Clip id -> length in seconds, rounded. Sources and licences: apps/web/public/video/CREDITS.md.
  const NEW: Record<string, number> = {
    // Real footage: U.S. Marine Corps and U.S. Army demos (public domain), wger (CC BY-SA 4.0), Your Move.
    'decline-push-ups': 5, 'archer-push-ups': 4, 'plank-shoulder-taps': 2, 'burpees': 10, 'jump-squats': 9, 'reverse-lunges': 9, 'single-leg-calf-raise': 9,
    'towel-rows-under-a-table': 9, 'single-leg-glute-bridge': 4,
    'bench-press': 9, 'incline-dumbbell-press': 9, 'barbell-row': 9, 'neutral-lat-pulldown': 9, 'cable-row': 9, 'neutral-grip-pull-up': 9,
    'smith-machine-squat': 9, 'romanian-deadlift': 9,
    'dumbbell-lateral-raise': 9, 'hammer-curl': 9, 'hip-thrust': 9, 'leg-press-feet-low': 9, 'lying-leg-curl': 9, 'triceps-pushdown': 9, 'leg-extension': 9,
    'seated-leg-curl': 9, 'standing-calf-raise': 9, 'seated-calf-raise': 9, 'cable-lateral-raise': 9, 'overhead-triceps-extension': 9,
    'chest-supported-row': 9, 'reverse-fly': 9, 'pec-deck': 9, 'hack-squat': 9, 'dumbbell-bench-press': 9,
    'decline-chest-press-machine': 9, // a flat machine press: closest free clip
    // Still AI clips: no free real footage found yet. The last three are PLACEHOLDERS whose form is not right.
    'pike-push-ups': 6, 'hollow-hold': 6, 'wall-sit': 6, 'bird-dog': 6,
  };
  const clips: [string, string, number][] = [
    ['push-ups', '/video/push-ups.mp4', 5],
    ['bulgarian-split-squat', '/video/bulgarian-split-squat.mp4', 5], ['bulgarian-split-squat-left', '/video/bulgarian-split-squat.mp4', 5], ['bulgarian-split-squat-right', '/video/bulgarian-split-squat.mp4', 5],
    ...Object.entries(NEW).map(([id, s]): [string, string, number] => [id, `/video/${id}.mp4`, s]),
  ];
  await prisma.exerciseVideo.deleteMany({ where: { exerciseId: { in: clips.map((c) => c[0]) } } });
  await prisma.exerciseVideo.createMany({ data: clips.map(([exerciseId, url, durationS]) => ({ exerciseId, url, durationS })) });
  for (const t of training.templates as { id: string; name: string; type: 'gym' | 'no_excuse'; focus: string | null; minutes: number; rounds?: number; exercises: TemplateRow[] }[]) {
    const data = { name: t.name, type: t.type, focus: t.focus, minutes: t.minutes, rounds: t.rounds ?? null };
    await prisma.workoutTemplate.upsert({ where: { id: t.id }, update: data, create: { id: t.id, ...data } });
    await prisma.workoutTemplateExercise.deleteMany({ where: { templateId: t.id } });
    await prisma.workoutTemplateExercise.createMany({
      data: t.exercises.map((x) => ({
        templateId: t.id, order: x.order, exerciseId: x.exerciseId, sets: x.sets ?? null, repsMin: x.repsMin ?? null, repsMax: x.repsMax ?? null,
        loadKg: x.loadKg ?? null, loadNote: x.loadNote ?? null, restS: x.restS, rir: x.rir ?? null, workS: x.workS ?? null,
      })),
    });
  }

  // The dev user is onboarded like the prototype's Alex, so every pillar sees a real plan.
  if (!(await prisma.profile.findUnique({ where: { userId: id } }))) {
    const today = new Date().toISOString().slice(0, 10);
    const r = onboardingRecords(id, onboardingInput.parse({
      sex: 'm', birthYear: 1998, heightCm: 180, weightKg: 82, job: 'desk', goal: 'lose', usualSteps: 7000, diet: 'omnivore',
      allergens: [], dislikes: [], maxMinutes: 35, mealsPerDay: 2, weeklyBudgetEur: 100, store: 'Carrefour drive', trainingDays: [0, 1, 3, 4],
    }), today);
    await prisma.$transaction([
      prisma.profile.create({ data: r.profile }),
      prisma.dailyLog.create({ data: r.weighIn }),
      prisma.phase.create({ data: r.phase }),
      prisma.nutritionTarget.create({ data: r.target }),
      prisma.engineDecision.create({ data: r.decision }),
    ]);
  }
  console.log(`seeded dev user ${id}, ${INGREDIENTS.length} ingredients, ${TEMPLATES.length} recipe templates, ${training.exercises.length} exercises, ${training.templates.length} workout programs`);
}

main().finally(() => prisma.$disconnect());
