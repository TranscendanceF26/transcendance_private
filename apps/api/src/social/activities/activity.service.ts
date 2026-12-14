// Owned by crew. Cheers (on something done) and nudges (on a miss), and the "share my missed targets" switch.
import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../platform/prisma.service';
import { CREW_EVENTS } from '../notifications/notification.events';

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly events?: EventEmitter2) {}

  /** The item, only if you may see it: yours, or from someone who shares a group with you (and shares misses, for a miss). */
  private async visibleItem(me: string, itemId: string) {
    const item = await this.prisma.activityItem.findUnique({ where: { id: itemId } });
    if (!item) throw new NotFoundException('Activity not found.');
    if (item.userId === me) return item;
    const mine = await this.prisma.groupMember.findMany({ where: { userId: me }, select: { groupId: true } });
    const shared = mine.length ? await this.prisma.groupMember.count({ where: { userId: item.userId, groupId: { in: mine.map((g) => g.groupId) } } }) : 0;
    if (!shared) throw new NotFoundException('Activity not found.');
    if (item.isMiss) {
      const owner = await this.prisma.user.findUnique({ where: { id: item.userId }, select: { shareMisses: true } });
      if (!owner?.shareMisses) throw new NotFoundException('Activity not found.');
    }
    return item;
  }

  /** Idempotent: two clicks at once are one cheer (primary key itemId+userId). */
  async cheer(me: string, itemId: string): Promise<void> {
    const item = await this.visibleItem(me, itemId);
    if (item.userId === me) throw new BadRequestException("You can't cheer yourself.");
    const r = await this.prisma.activityCheer.createMany({ data: [{ itemId, userId: me }], skipDuplicates: true });
    if (r.count === 1) this.events?.emit(CREW_EVENTS.CHEER_CREATED, { itemId, userId: me, ownerId: item.userId, isMiss: item.isMiss });
  }

  async uncheer(me: string, itemId: string): Promise<void> {
    await this.visibleItem(me, itemId);
    await this.prisma.activityCheer.deleteMany({ where: { itemId, userId: me } });
  }

  async getSharing(me: string): Promise<{ shareMisses: boolean }> {
    const u = await this.prisma.user.findUnique({ where: { id: me }, select: { shareMisses: true } });
    return { shareMisses: !!u?.shareMisses };
  }
  async setSharing(me: string, shareMisses: boolean): Promise<{ shareMisses: boolean }> {
    await this.prisma.user.update({ where: { id: me }, data: { shareMisses } });
    return { shareMisses };
  }
}
