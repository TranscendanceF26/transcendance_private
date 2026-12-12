// Owned by crew. STUB of the crew leaderboard (GET /api/crew/points, not built yet): the prototype's sample group, as
// CLAUDE.md §1 asks, scored with the plan's points rules. Swap it for the API when it lands; the board does not change.
import { ranks, withPodiums, type MemberWeeks } from '../../plan/quest/points';

export type PointsRange = 'week' | 'month' | 'season';
export interface PointsRow { id: string; name: string; you: boolean; points: number; perfectDays: number; rank: number }

const full = (n: number): [number, number][] => Array.from({ length: n }, () => [5, 5]);
const SAMPLE: (MemberWeeks & { name: string })[] = [
  { id: 'nora', name: 'Nora', weeks: [[...full(4), [4, 5], [3, 5]], [...full(6), [4, 5]], full(5)] },
  { id: 'lea', name: 'Léa', weeks: [[...full(3), [4, 5], [4, 5], [3, 5]], [...full(5), [2, 5]], full(4)] },
  { id: 'yanis', name: 'Yanis', weeks: [[...full(1), [4, 5], [4, 5], [4, 5], [3, 5], [3, 5]], [[4, 5], [4, 5], [3, 5]], [[3, 5]]] },
  { id: 'you', name: 'You', weeks: [[[2, 5]]] },
];

/** The sample group's rows for a range, best first; ties share the rank. */
export function samplePoints(range: PointsRange): PointsRow[] {
  const all = withPodiums(SAMPLE);
  const pts = all.map((m) => m[range]);
  const r = ranks(pts);
  return SAMPLE.map((m, i) => ({ id: m.id, name: m.name, you: m.id === 'you', points: pts[i]!, perfectDays: all[i]!.perfectDays, rank: r[i]! }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
}
