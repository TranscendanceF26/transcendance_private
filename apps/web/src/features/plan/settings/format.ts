// Owned by plan. Reading what the user typed in Settings > "Your plan".

/** A budget in euros, "85" or "85,5": 10 to 500, or null. */
export function parseBudget(s: string): number | null {
  const n = Number(s.trim().replace(',', '.'));
  return /^\d+([.,]\d{1,2})?$/.test(s.trim()) && n >= 10 && n <= 500 ? n : null;
}
