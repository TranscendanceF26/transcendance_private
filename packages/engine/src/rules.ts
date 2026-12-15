// Owned by plan. Every threshold the engine uses, in one place. Source: the coach's guide ("Système fluide") via docs/product.md §3–§6.
// Values marked DEFAULT are our choice where the guide gives no number; each is justified in docs/engine-defaults.md. Change them here only.
// The coach's priority for food: the daily (weekly) calorie total is king; macros are an optimisation on top.
export const RULES = {
  kcalStep: 200, // §3.3: every change is ±200 kcal…
  carbsStepG: 50, // …on carbs only (200 / 4)
  weeklyBalanceMinKcal: 30, // DEFAULT: the days left are re-sized only when the weekly total moves them by 30 kcal or more (no churn for a rounding)
  proteinPerKg: { min: 1.6, max: 2.2, lose: 1.8, muscle: 2 }, // §3.3; lose/muscle values from the onboarding prototype
  fatPerKg: 1,
  fibrePer1000Kcal: 15,
  waitHoursAfterChange: 72, // guide: stagnation ~72 h; wait 72 h (reverse) / 3–5 days (pre-prep) after a change: we use the 3-day low end
  trendWindowDays: 7,
  minWeighInsForTrend: 5, // DEFAULT: at least 5 weigh-ins in the last 7 days
  stagnationKgPerWeek: 0.2, // DEFAULT: |slope| under 0.2 kg/week = stagnating
  strongFatigueSignals: 2, // DEFAULT: in fat loss, 2+ ticked signals = "too strong" (guide: "trop importants"); a stall right after a cut also ends the descent
  bulkFatigueSignals: 1, // guide, lean bulk: any deficit signal ("apparition de signaux") → +200
  leanBulkSurplus: 0.05, // guide D: start at +5–10 % of maintenance (we start at the low end)
  resetWeeks: { min: 4, max: 6 }, // guide E: deficit + reverse diet in about 4–6 weeks in total
  resetDeficitMaxWeeks: 4, // DEFAULT: the deficit part stops at 4 weeks so the reverse diet fits in the 6
  steps: { min: 8000, max: 20000, recommendedMin: 12000 }, // guide: 12k–20k recommended, a weekly average; DEFAULT: 8k floor for the onboarding cap
  volumeSetsPerWeek: { maintenance: [3, 5], moderate: [6, 12], priority: [12, 20] }, // guide; priority is "12+": DEFAULT upper bound 20
  maxPriorityMuscles: 3, // DEFAULT: guide says "not all muscles" can be priority (recovery)
  repRange: { min: 5, max: 15 },
  progressionKg: { upper: 2.5, lower: 5 },
  topRir: 2, // guide: effort 0–2 RIR; all sets at the top of the range at ≤ 2 RIR → add load
  restS: { isolation: [90, 120], compound: [180, 300] }, // guide: isolation 1:30–2:00, compound 3–5 min
  noExcuseStepS: 5,
  kidPortion: 0.6, // DEFAULT: a child eats about 60% of an adult portion (household groceries)
  // Portion sizing: protein and carb scales are soft limits for the macro balance only. Calories are then always hit
  // (±kcalTolerance) by scaling the protein and carb sources together, whatever the scale.
  portion: { proteinScale: [0.6, 1.6], carbScale: [0.3, 2.4], roundG: 5, exactUnderG: 30, kcalTolerance: 0.03 },
  mealShares: { 1: [1], 2: [0.45, 0.55], 3: [0.25, 0.35, 0.4] } as Record<1 | 2 | 3, number[]>,
} as const;
