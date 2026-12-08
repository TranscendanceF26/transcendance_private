// Owned by plan. Every threshold the engine uses, in one place. Source: docs/product.md §3–§6.
// Values marked DEFAULT are our choice where the coach's program gives no number: change them here only.
export const RULES = {
  kcalStep: 200, // §3.3: every change is ±200 kcal…
  carbsStepG: 50, // …on carbs only (200 / 4)
  proteinPerKg: { min: 1.6, max: 2.2, lose: 1.8, muscle: 2 }, // §3.3; lose/muscle values from the onboarding prototype
  fatPerKg: 1,
  fibrePer1000Kcal: 15,
  waitHoursAfterChange: 72, // §3.4: judge a change after 72 h
  trendWindowDays: 7,
  minWeighInsForTrend: 5, // DEFAULT: at least 5 weigh-ins in the last 7 days
  stagnationKgPerWeek: 0.2, // DEFAULT: |slope| under 0.2 kg/week = stagnating
  strongFatigueSignals: 2, // DEFAULT: 2 or more ticked signals = "too strong" (§3.4 B1)
  leanBulkSurplus: 0.05, // §3.4 D: start at +5–10 % of maintenance (we start at the low end)
  resetWeeks: { min: 4, max: 6 },
  steps: { min: 8000, max: 20000, recommendedMin: 12000 }, // onboarding cap is clamped to 8k–20k
  volumeSetsPerWeek: { maintenance: [3, 5], moderate: [6, 12], priority: [12, 20] }, // §3.5; DEFAULT upper bound for priority
  maxPriorityMuscles: 3,
  repRange: { min: 5, max: 15 },
  progressionKg: { upper: 2.5, lower: 5 },
  topRir: 2, // all sets at the top of the range at ≤ 2 RIR → add load
  noExcuseStepS: 5,
  portion: { proteinScale: [0.6, 1.6], carbScale: [0.3, 2.4], roundG: 5, exactUnderG: 30 }, // from the prototype's portion()
  mealShares: { 1: [1], 2: [0.45, 0.55], 3: [0.25, 0.35, 0.4] } as Record<1 | 2 | 3, number[]>,
} as const;
