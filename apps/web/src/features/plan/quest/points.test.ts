import { describe, expect, it } from 'vitest';
import { day, ranks, week, withPodiums } from './points';

describe('points', () => {
  it('10 a quest, +25 for a perfect day, never more than 75', () => {
    expect(day(0)).toBe(0); expect(day(3)).toBe(30); expect(day(5)).toBe(75);
    expect(day(3, 3)).toBe(55); // a day with three quests planned is perfect at 3
  });
  it('a full week adds 50', () => {
    const perfect: [number, number][] = Array(7).fill([5, 5]);
    expect(week(perfect)).toBe(7 * 75 + 50);
    expect(week([[5, 5], [4, 5]])).toBe(75 + 40);
  });
  it('ties share the rank', () => { expect(ranks([10, 10, 7])).toEqual([1, 1, 3]); });
  it('podium bonuses on closed weeks only', () => {
    const r = withPodiums([
      { id: 'a', weeks: [[[2, 5]], Array(7).fill([5, 5])] },
      { id: 'b', weeks: [[[5, 5]], Array(7).fill([3, 5])] },
    ]);
    expect(r[0]!.week).toBe(20); expect(r[1]!.week).toBe(75);
    expect(r[0]!.weekPts[1]).toBe(575 + 60); expect(r[1]!.weekPts[1]).toBe(210 + 30);
    expect(r[0]!.season).toBe(20 + 635); expect(r[1]!.perfectDays).toBe(1);
  });
});
