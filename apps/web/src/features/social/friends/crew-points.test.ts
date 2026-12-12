// Owned by crew. The leaderboard stub: ranks follow the plan's points rules, ties share a rank.
import { describe, expect, it } from 'vitest';
import { samplePoints } from './crew-points';

describe('samplePoints', () => {
  it('ranks the sample group best first, with you last this week', () => {
    const rows = samplePoints('week');
    expect(rows.map((r) => r.rank)).toEqual([...rows.map((r) => r.rank)].sort((a, b) => a - b));
    expect(rows.at(-1)).toMatchObject({ name: 'You', points: 20, rank: 4 });
  });
  it('counts podiums into the month and the season', () => {
    const week = samplePoints('week'), season = samplePoints('season');
    for (const r of season) expect(r.points).toBeGreaterThanOrEqual(week.find((w) => w.id === r.id)!.points);
  });
});
