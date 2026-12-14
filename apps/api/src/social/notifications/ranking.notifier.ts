// Owned by crew. "Weekly ranking: you are 4th in 42 Crew." every Sunday from 20:00 UTC.
// A timer checks every 10 minutes; the dedupe key (week + group) makes the notification exist once per person even if the
// server restarts or several instances run. RANKING_NOTIFY=off disables it. (Time zone: UTC, like the board.)
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../platform/prisma.service';
import { BoardService, weekStartOf } from '../activities/board.service';
import { NotificationsService } from './notifications.service';

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

@Injectable()
export class RankingNotifier implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(RankingNotifier.name);
  private timer?: ReturnType<typeof setInterval>;
  now = () => Date.now(); // overridable in tests

  constructor(private readonly prisma: PrismaService, private readonly board: BoardService, private readonly notifications: NotificationsService) {}

  onModuleInit() {
    if (process.env.RANKING_NOTIFY === 'off') return;
    this.timer = setInterval(() => void this.tick().catch((e) => this.log.warn(`Ranking tick failed: ${(e as Error).message}`)), 10 * 60_000);
    this.timer.unref?.();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** Returns how many notifications were created (0 outside Sunday evening). */
  async tick(): Promise<number> {
    const t = this.now();
    const d = new Date(t);
    if (d.getUTCDay() !== 0 || d.getUTCHours() < 20) return 0;
    const week = weekStartOf(t);
    let created = 0;
    for (const g of await this.prisma.group.findMany({ select: { id: true, name: true } })) {
      for (const m of await this.prisma.groupMember.findMany({ where: { groupId: g.id }, select: { userId: true } })) {
        const b = await this.board.board(m.userId, g.id);
        const idx = b.ranking.findIndex((r) => r.id === m.userId);
        if (idx < 0 || b.ranking.length < 2) continue; // not ranked, or nobody to compare with
        created += await this.notifications.notify([m.userId], {
          kind: 'rank', actorId: null, text: `Weekly ranking: you are ${ordinal(idx + 1)} in ${g.name}.`,
          ref: { type: 'group', id: g.id, groupId: g.id }, dedupeKey: `rank:${week}:${g.id}`,
        });
      }
    }
    return created;
  }
}
