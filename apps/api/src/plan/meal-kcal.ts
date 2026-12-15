// Owned by plan.
/** The day's intake as logged: the planned kcal of the meals cooked, plus what the user ate instead of the ones skipped. */
export function dayKcal(meals: { eaten: boolean | null; kcal: number; kcalInstead: number | null }[]): number {
  return meals.reduce((s, m) => s + (m.eaten ? m.kcal : m.eaten === false ? (m.kcalInstead ?? 0) : 0), 0);
}
