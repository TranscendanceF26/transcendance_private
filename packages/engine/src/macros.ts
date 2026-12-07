// Owned by plan (Goal 1). Example rule to show the shape: pure functions, unit-tested. Replace freely.
// Rules: docs/product.md §3.3. Protein 1.6–2.2 g/kg, fat ~1 g/kg, carbs the rest, fibre 15 g per 1,000 kcal.
export interface Macros { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number }

export function macrosFor(weightKg: number, kcal: number, proteinPerKg = 2): Macros {
  if (weightKg <= 0 || kcal <= 0) throw new Error('weightKg and kcal must be positive');
  if (proteinPerKg < 1.6 || proteinPerKg > 2.2) throw new Error('protein must be 1.6–2.2 g/kg');
  const proteinG = Math.round(weightKg * proteinPerKg);
  const fatG = Math.round(weightKg);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { kcal, proteinG, fatG, carbsG, fibreG: Math.round((kcal / 1000) * 15) };
}
