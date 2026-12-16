// Owned by crew. Turns what happens in the groups into notifications.
// Handlers never throw: a notification problem must not break the post, like or cheer that caused it.
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../platform/prisma.service';
import {
  CREW_EVENTS, DONE_ACTIVITY_KINDS, type ActivityStored, type CheerCreated,
  type CommentCreated, type LikeCreated, type PostCreated
} from './notification.events';
import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationsListener {
  private readonly log = new Logger(NotificationsListener.name);
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

  private async safely(what: string, fn: () => Promise<unknown>): Promise<void> {
    try { await fn(); } catch (e) { this.log.warn(`${what}: ${(e as Error).message}`); }
  }

  /** Everybody who shares at least one group with `userId`, except `userId`. */
  private async groupMates(userId: string): Promise<string[]> {
    const mine = await this.prisma.groupMember.findMany({ where: { userId }, select: { groupId: true } });
    if (!mine.length) return [];
    const all = await this.prisma.groupMember.findMany({ where: { groupId: { in: mine.map((g) => g.groupId) } }, select: { userId: true } });
    return [...new Set(all.map((m) => m.userId))].filter((id) => id !== userId);
  }

  @OnEvent(CREW_EVENTS.POST_CREATED)
  onPost(e: PostCreated) {
    return this.safely('post notification', async () => {
      const [group, members] = await Promise.all([
        this.prisma.group.findUnique({ where: { id: e.groupId } }),
        this.prisma.groupMember.findMany({ where: { groupId: e.groupId }, select: { userId: true } }),
      ]);
      if (!group) return;
      await this.notifications.notify(members.map((m) => m.userId), {
        kind: 'social', actorId: e.authorId, text: `${e.hasPhoto ? 'posted a photo' : 'posted'} in ${group.name}`,
        ref: { type: 'post', id: e.postId, groupId: e.groupId },
      });
    });
  }

  @OnEvent(CREW_EVENTS.COMMENT_CREATED)
  onComment(e: CommentCreated) {
    return this.safely('comment notification', async () => {
      const post = await this.prisma.post.findUnique({ where: { id: e.postId } });
      if (!post) return;
      await this.notifications.notify([post.authorId], { kind: 'social', actorId: e.authorId, text: 'commented on your post', ref: { type: 'post', id: post.id, groupId: post.groupId } });
    });
  }

  @OnEvent(CREW_EVENTS.LIKE_CREATED)
  onLike(e: LikeCreated) {
    return this.safely('like notification', async () => {
      const post = await this.prisma.post.findUnique({ where: { id: e.postId } });
      if (!post) return;
      await this.notifications.notify([post.authorId], { kind: 'social', actorId: e.userId, text: 'liked your post', ref: { type: 'post', id: post.id, groupId: post.groupId } });
    });
  }

  @OnEvent(CREW_EVENTS.CHEER_CREATED)
  onCheer(e: CheerCreated) {
    return this.safely('cheer notification', async () => {
      await this.notifications.notify([e.ownerId], { kind: 'social', actorId: e.userId, text: e.isMiss ? 'sent you a nudge' : 'cheered you on', ref: { type: 'activity', id: e.itemId } });
    });
  }

  /** A friend did something: tell their group-mates. A miss only goes out if its owner shares missed targets. */
  @OnEvent(CREW_EVENTS.ACTIVITY_STORED)
  onActivity(e: ActivityStored) {
    return this.safely('activity notification', async () => {
      if (!e.isMiss && !DONE_ACTIVITY_KINDS.has(e.kind)) return; // phase changes and the like are not notified
      if (e.isMiss) {
        const owner = await this.prisma.user.findUnique({ where: { id: e.userId }, select: { shareMisses: true } });
        if (!owner?.shareMisses) return;
      }
      const mates = await this.groupMates(e.userId);
      await this.notifications.notify(mates, {
        kind: e.isMiss ? 'miss' : 'done', actorId: e.userId,
        text: e.isMiss ? `${e.label}. Send a nudge?` : e.label,
        ref: { type: 'activity', id: e.itemId },
      });
    });
  }
}
