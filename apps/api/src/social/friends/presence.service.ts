// Owned by crew. Online status: the web pings POST /api/presence every ~60 s while the tab is visible.
// "Online" = seen in the last 2 minutes (see friends.service). The database is written at most every 30 s per user.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../platform/prisma.service';

export const MIN_WRITE_GAP_MS = 30_000;

@Injectable()
export class PresenceService {
  private readonly lastWrite = new Map<string, number>();

  now = () => Date.now(); // overridable in tests

  constructor(private readonly prisma: PrismaService) {}

  async touch(userId: string): Promise<void> {
    const t = this.now();
    const prev = this.lastWrite.get(userId);
    if (prev !== undefined && t - prev < MIN_WRITE_GAP_MS) return;
    this.lastWrite.set(userId, t);
    await this.prisma.user.update({ where: { id: userId }, data: { lastSeenAt: new Date(t) } });
  }

  /** The user has no open connection left: offline now, not in two minutes. */
  async clear(userId: string): Promise<void> {
    this.lastWrite.delete(userId);
    await this.prisma.user.update({ where: { id: userId }, data: { lastSeenAt: null } });
  }
}
