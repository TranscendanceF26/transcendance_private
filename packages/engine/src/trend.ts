// Owned by plan. The weight trend: decisions use it, never a single weigh-in (§3.4).
import { RULES } from './rules';

export interface WeighIn { date: string; kg: number } // date: YYYY-MM-DD, morning weigh-in
export type Direction = 'down' | 'flat' | 'up';
export interface Trend { avg7Kg: number; slopeKgPerWeek: number; direction: Direction; weighIns: number }

const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;

/** Least-squares slope over the last 7 days. `null` when there are too few weigh-ins to judge. */
export function weightTrend(logs: WeighIn[], today: string): Trend | null {
  const t = day(today);
  const pts = logs.filter((l) => t - day(l.date) >= 0 && t - day(l.date) < RULES.trendWindowDays);
  if (pts.length < RULES.minWeighInsForTrend) return null;
  const xs = pts.map((p) => day(p.date)), ys = pts.map((p) => p.kg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i]! - my); den += (x - mx) ** 2; });
  const slope = den === 0 ? 0 : (num / den) * 7;
  const s = RULES.stagnationKgPerWeek;
  return {
    avg7Kg: Math.round(my * 10) / 10,
    slopeKgPerWeek: Math.round(slope * 100) / 100,
    direction: slope <= -s ? 'down' : slope >= s ? 'up' : 'flat',
    weighIns: pts.length,
  };
}
