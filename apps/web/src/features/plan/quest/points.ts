// Owned by plan. The points rules of the crew leaderboard (5.txt §3, CLAUDE.md J.47b), as pure functions so the API
// (GET /api/crew/points) and the web app compute the same numbers. Ported from the prototype's src/points.js without its
// demo history generator.
//   Day:   10 pts per quest logged (weight, steps, each meal, training; a rest day counts as training done),
//          +25 "perfect day" when every quest of the day is done → max 75 a day with 5 quests.
//   Week:  sum of the days, +50 when all 7 days are perfect ("full week").
//   Podium: when a week closes (Sunday night), in each group: 1st +60, 2nd +30, 3rd +15. Ties share the rank.
//   Month: the last 4 weeks, podiums included. Season: every week since the user joined.
export const QUEST = 10, PERFECT = 25, FULLWEEK = 50, PODIUM = [60, 30, 15] as const;

/** Points of one day: n quests done out of `of` (5 on a normal day; fewer when a meal is not planned). */
export const day = (n: number, of = 5) => n * QUEST + (of > 0 && n === of ? PERFECT : 0);
/** A week: one entry per day lived so far, [done, of]. */
export const week = (days: [number, number][]) => days.reduce((a, [n, of]) => a + day(n, of), 0) + (days.length === 7 && days.every(([n, of]) => n === of) ? FULLWEEK : 0);
export const podium = (rank: number) => PODIUM[rank - 1] ?? 0;

export interface MemberWeeks { id: string; /** weeks[0] = this week (partial), then older weeks. */ weeks: [number, number][][] }
export interface MemberPoints extends MemberWeeks { week: number; month: number; season: number; perfectDays: number; weekPts: number[] }

/** Ranks with ties: [10, 10, 7] → [1, 1, 3]. */
export function ranks(points: number[]): number[] {
  const order = points.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
  const out: number[] = [];
  let rank = 0, last = -1;
  order.forEach((o, k) => { if (o.p !== last) rank = k + 1; last = o.p; out[o.i] = rank; });
  return out;
}

/** Every member's totals, with the podium bonus of every closed week (index ≥ 1) in the group. */
export function withPodiums(members: MemberWeeks[]): MemberPoints[] {
  const n = Math.max(0, ...members.map((m) => m.weeks.length));
  const base = members.map((m) => Array.from({ length: n }, (_, w) => (m.weeks[w] ? week(m.weeks[w]) : 0)));
  const pts = base.map((b) => [...b]);
  for (let w = 1; w < n; w++) {
    const r = ranks(base.map((b) => b[w]!));
    members.forEach((_, i) => { pts[i]![w]! += podium(r[i]!); });
  }
  return members.map((m, i) => {
    const weekPts = pts[i]!;
    return { ...m, weekPts, week: weekPts[0] ?? 0, month: weekPts.slice(0, 4).reduce((a, b) => a + b, 0), season: weekPts.reduce((a, b) => a + b, 0), perfectDays: (m.weeks[0] ?? []).filter(([d, of]) => d === of && of > 0).length };
  });
}
