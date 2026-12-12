import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { NoAdherence, type DayAdherence, type WeekAdherence } from '../src/social/activities/adherence.port';
import { BoardService, scoreOf, visibleDay, weekStartOf } from '../src/social/activities/board.service';
import { GroupsService } from '../src/social/groups/groups.service';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM, OUT] = [id(1), id(2), id(3), id(4)];
const NOW = Date.UTC(2026, 11, 9, 12, 0, 0); // Wednesday 9 Dec 2026

const day = (userId: string, over: Partial<DayAdherence> = {}): DayAdherence => ({ userId, workout: { name: 'Lower 2', done: true }, steps: 8200, stepsTarget: 10000, mealsFollowed: 2, mealsPlanned: 3, streakDays: 4, ...over });
const week = (userId: string, over: Partial<WeekAdherence> = {}): WeekAdherence => ({ userId, workoutsDone: 2, workoutsPlanned: 4, stepDaysHit: 3, stepDaysPlanned: 3, mealsFollowed: 5, mealsPlanned: 9, ...over });

describe('weekStartOf', () => {
  it('is the Monday of the week', () => {
    expect(weekStartOf(NOW)).toBe('2026-12-07');
    expect(weekStartOf(Date.UTC(2026, 11, 7, 0, 0, 0))).toBe('2026-12-07'); // Monday itself
    expect(weekStartOf(Date.UTC(2026, 11, 13, 23, 59, 0))).toBe('2026-12-07'); // Sunday evening
    expect(weekStartOf(Date.UTC(2026, 11, 14, 0, 0, 0))).toBe('2026-12-14'); // next Monday
  });
});

describe('scoreOf', () => {
  it('is done over planned, as a rounded percentage', () => {
    expect(scoreOf(week('u', { workoutsDone: 4, workoutsPlanned: 4, stepDaysHit: 5, stepDaysPlanned: 5, mealsFollowed: 15, mealsPlanned: 15 }))).toBe(100);
    expect(scoreOf(week('u'))).toBe(Math.round((100 * (2 + 3 + 5)) / (4 + 3 + 9)));
    expect(scoreOf(week('u', { workoutsDone: 0, stepDaysHit: 0, mealsFollowed: 0 }))).toBe(0);
  });
  it('cannot go over 100 when someone does more than planned', () => {
    expect(scoreOf(week('u', { workoutsDone: 9, stepDaysHit: 9, mealsFollowed: 99 }))).toBe(100);
  });
  it('is null when nothing was planned yet', () => {
    expect(scoreOf(week('u', { workoutsPlanned: 0, stepDaysPlanned: 0, mealsPlanned: 0 }))).toBeNull();
  });
});

describe('visibleDay', () => {
  it('shows everything for yourself or someone who shares missed targets', () => {
    const v = visibleDay(day('u', { workout: { name: 'Lower 2', done: false }, steps: 3000 }), true);
    expect(v).toMatchObject({ workout: { name: 'Lower 2', done: false }, steps: 3000, stepsTarget: 10000, stepsHit: false, meals: { followed: 2, planned: 3 }, streakDays: 4 });
  });
  it('shows only what was done for someone who does not share', () => {
    const v = visibleDay(day('u', { workout: { name: 'Lower 2', done: false }, steps: 3000, mealsFollowed: 1 }), false);
    expect(v).toMatchObject({ workout: null, steps: null, stepsTarget: null, stepsHit: false, meals: null });
  });
  it('shows the good parts of a non-sharer: workout done, step target hit, all meals followed', () => {
    const v = visibleDay(day('u', { steps: 10500, mealsFollowed: 3 }), false);
    expect(v).toMatchObject({ workout: { name: 'Lower 2', done: true }, steps: 10500, stepsHit: true, meals: { followed: 3, planned: 3 } });
  });
  it('has no meals line when none were planned', () => {
    expect(visibleDay(day('u', { mealsPlanned: 0, mealsFollowed: 0 }), true).meals).toBeNull();
  });
});

describe('BoardService', () => {
  async function setup(adherence: { getDay: any; getWeek: any }, shares: Record<string, boolean> = {}) {
    const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Out')].map((u) => ({ ...u, shareMisses: !!shares[u.id] })) });
    const g = await db.group.create({ data: { name: 'Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }, { userId: SAM }] } } });
    const photos = { remove: vi.fn() };
    const svc = new BoardService(db as never, new GroupsService(db as never, photos as never), adherence as never);
    svc.now = () => NOW;
    return { db, gid: g.id as string, svc };
  }
  const port = (days: DayAdherence[], weeks: WeekAdherence[]) => ({ getDay: vi.fn(async () => days), getWeek: vi.fn(async () => weeks) });

  it('asks plan for today and this week, for the group members only', async () => {
    const p = port([], []);
    const s = await setup(p);
    await s.svc.board(ALEX, s.gid);
    expect(p.getDay).toHaveBeenCalledWith(expect.arrayContaining([ALEX, NORA, SAM]), '2026-12-09');
    expect(p.getWeek).toHaveBeenCalledWith(expect.arrayContaining([ALEX, NORA, SAM]), '2026-12-07');
    expect(p.getDay.mock.calls[0]![0]).not.toContain(OUT);
  });

  it('lists you first, then the others by name, with their day', async () => {
    const s = await setup(port([day(ALEX), day(NORA), day(SAM)], []), { [NORA]: true, [SAM]: true });
    const b = await s.svc.board(NORA, s.gid);
    expect(b.members.map((m) => [m.displayName, m.you])).toEqual([['Nora', true], ['Alex', false], ['Sam', false]]);
    expect(b.members[0]!.day).toMatchObject({ steps: 8200, meals: { followed: 2, planned: 3 } });
  });

  it('hides the misses of someone who does not share, in the board and in the ranking', async () => {
    const days = [day(ALEX), day(NORA, { workout: { name: 'Push', done: false }, mealsFollowed: 0 }), day(SAM)];
    const weeks = [week(ALEX), week(NORA, { workoutsDone: 0 }), week(SAM, { workoutsDone: 4, stepDaysHit: 3, mealsFollowed: 9 })];
    const s = await setup(port(days, weeks), { [SAM]: true }); // Alex and Nora do not share, Sam does
    const b = await s.svc.board(ALEX, s.gid);
    const nora = b.members.find((m) => m.id === NORA)!;
    expect(nora.day).toMatchObject({ workout: null, meals: null }); // her misses stay hidden
    expect(b.ranking.map((r) => r.displayName).sort()).toEqual(['Alex', 'Sam']); // Nora is not ranked, you always are
    expect(b.youShare).toBe(false);
  });

  it('ranks by score, best first, with ties by name', async () => {
    const weeks = [week(ALEX, { workoutsDone: 4, stepDaysHit: 3, mealsFollowed: 9 }), week(NORA), week(SAM)];
    const s = await setup(port([], weeks), { [ALEX]: true, [NORA]: true, [SAM]: true });
    const b = await s.svc.board(ALEX, s.gid);
    expect(b.ranking.map((r) => [r.displayName, r.score])).toEqual([['Alex', 100], ['Nora', 63], ['Sam', 63]]);
    expect(b.ranking[0]).toMatchObject({ you: true });
    expect(b.youShare).toBe(true);
  });

  it('leaves out people with nothing planned yet', async () => {
    const s = await setup(port([], [week(ALEX), week(NORA, { workoutsPlanned: 0, stepDaysPlanned: 0, mealsPlanned: 0 })]), { [NORA]: true });
    expect((await s.svc.board(ALEX, s.gid)).ranking.map((r) => r.displayName)).toEqual(['Alex']);
  });

  it('works with no adherence data at all: names, no numbers, no ranking', async () => {
    const s = await setup(new NoAdherence());
    const b = await s.svc.board(ALEX, s.gid);
    expect(b.members).toHaveLength(3);
    expect(b.members.every((m) => m.day === null)).toBe(true);
    expect(b.ranking).toEqual([]);
  });

  it('exposes no email, and only members can ask', async () => {
    const s = await setup(port([day(ALEX)], [week(ALEX)]));
    const b = await s.svc.board(ALEX, s.gid);
    expect(Object.keys(b.members[0]!).sort()).toEqual(['avatarUrl', 'day', 'displayName', 'id', 'shares', 'you']);
    await expect(s.svc.board(OUT, s.gid)).rejects.toBeInstanceOf(NotFoundException);
  });
});
