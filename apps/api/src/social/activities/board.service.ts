// Owned by crew. The Today board and the week ranking of a group, from plan's adherence (never weight or calories).
// Privacy: someone who does not share missed targets shows only what they did, and is not in the ranking
// (a score would reveal the misses). You always see yourself in full.
import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../platform/prisma.service';
import { ADHERENCE_PORT, type AdherencePort, type DayAdherence, type WeekAdherence } from '@stepzero/contracts';
import { GroupsService } from '../groups/groups.service';

export interface DayView {
  workout: { name: string; done: boolean } | null;
  steps: number | null; stepsTarget: number | null; stepsHit: boolean;
  meals: { followed: number; planned: number } | null;
  streakDays: number;
}
export interface BoardRow { id: string; displayName: string; avatarUrl: string | null; you: boolean; shares: boolean; day: DayView | null }
export interface RankRow { id: string; displayName: string; avatarUrl: string | null; you: boolean; score: number }
export interface Board { date: string; weekStart: string; youShare: boolean; members: BoardRow[]; ranking: RankRow[] }

const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/** The Monday of the week containing `now` (UTC), 'YYYY-MM-DD'. */
export function weekStartOf(now: number): string {
  const d = new Date(now);
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return isoDate(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - sinceMonday));
}

/** Workouts done, step days hit and meals followed, over what was planned so far. 0 to 100, or null if nothing was planned. */
export function scoreOf(w: WeekAdherence): number | null {
  const planned = w.workoutsPlanned + w.stepDaysPlanned + w.mealsPlanned;
  if (planned <= 0) return null;
  const done = Math.min(w.workoutsDone, w.workoutsPlanned) + Math.min(w.stepDaysHit, w.stepDaysPlanned) + Math.min(w.mealsFollowed, w.mealsPlanned);
  return Math.round((100 * done) / planned);
}

/** What the group may see of someone's day. `full` = you, or someone who shares missed targets. */
export function visibleDay(d: DayAdherence, full: boolean): DayView {
  const hit = d.stepsTarget > 0 && d.steps >= d.stepsTarget;
  const allMeals = d.mealsPlanned > 0 && d.mealsFollowed >= d.mealsPlanned;
  if (full) {
    return {
      workout: d.workout, steps: d.steps, stepsTarget: d.stepsTarget, stepsHit: hit,
      meals: d.mealsPlanned > 0 ? { followed: d.mealsFollowed, planned: d.mealsPlanned } : null, streakDays: d.streakDays,
    };
  }
  return {
    workout: d.workout?.done ? d.workout : null,
    steps: hit ? d.steps : null, stepsTarget: hit ? d.stepsTarget : null, stepsHit: hit,
    meals: allMeals ? { followed: d.mealsFollowed, planned: d.mealsPlanned } : null,
    streakDays: d.streakDays,
  };
}

@Injectable()
export class BoardService {
  now = () => Date.now(); // overridable in tests

  constructor(
    private readonly prisma: PrismaService,
    private readonly groups: GroupsService,
    @Inject(ADHERENCE_PORT) private readonly adherence: AdherencePort,
  ) {}

  async board(me: string, groupId: string): Promise<Board> {
    await this.groups.requireMember(me, groupId);
    const ids = (await this.prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } })).map((m) => m.userId);
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true, avatarUrl: true, shareMisses: true } });
    const t = this.now();
    const [date, weekStart] = [isoDate(t), weekStartOf(t)];
    const [days, weeks] = await Promise.all([this.adherence.getDay(ids, date), this.adherence.getWeek(ids, weekStart)]);

    const members: BoardRow[] = users.map((u) => {
      const day = days.find((d) => d.userId === u.id);
      return { id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl, you: u.id === me, shares: u.shareMisses, day: day ? visibleDay(day, u.id === me || u.shareMisses) : null };
    }).sort((a, b) => Number(b.you) - Number(a.you) || a.displayName.localeCompare(b.displayName));

    const ranking: RankRow[] = [];
    for (const u of users) {
      if (u.id !== me && !u.shareMisses) continue;
      const w = weeks.find((x) => x.userId === u.id);
      const score = w ? scoreOf(w) : null;
      if (score !== null) ranking.push({ id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl, you: u.id === me, score });
    }
    ranking.sort((a, b) => b.score - a.score || a.displayName.localeCompare(b.displayName));

    return { date, weekStart, youShare: !!users.find((u) => u.id === me)?.shareMisses, members, ranking };
  }
}
