// Owned by crew. Turns what happens in the groups into "something changed" hints for the people who are connected.
// Hints carry ids only. Handlers never throw: live updates must not break the action that caused them.
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../platform/prisma.service';
import { CREW_EVENTS, type ActivityStored, type CheerCreated, type CommentCreated, type FeedChanged, type LikeCreated, type NotificationsCreated, type PostCreated } from '../notifications/notification.events';
import { RealtimeHub } from './realtime.hub';

@Injectable()
export class RealtimeListener {
  private readonly log = new Logger(RealtimeListener.name);
  constructor(private readonly prisma: PrismaService, private readonly hub: RealtimeHub) {}

  private async safely(what: string, fn: () => Promise<unknown>): Promise<void> {
    try { await fn(); } catch (e) { this.log.warn(`${what}: ${(e as Error).message}`); }
  }
  private async members(groupId: string): Promise<string[]> {
    return (await this.prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } })).map((m) => m.userId);
  }
  /** "The feed of every group this person is in changed", told to the members, or to that person alone when only they can see it. */
  private async feedChangedAround(userId: string, onlyThem = false): Promise<void> {
    const groups = await this.prisma.groupMember.findMany({ where: { userId }, select: { groupId: true } });
    for (const g of groups) this.hub.sendToUsers(onlyThem ? [userId] : await this.members(g.groupId), { t: 'feed', g: g.groupId });
  }
  private async sharesMisses(userId: string): Promise<boolean> {
    return !!(await this.prisma.user.findUnique({ where: { id: userId }, select: { shareMisses: true } }))?.shareMisses;
  }

  @OnEvent(CREW_EVENTS.POST_CREATED)
  onPost(e: PostCreated) {
    return this.safely('post hint', async () => this.hub.sendToUsers(await this.members(e.groupId), { t: 'feed', g: e.groupId }));
  }
  @OnEvent(CREW_EVENTS.COMMENT_CREATED)
  onComment(e: CommentCreated) {
    return this.safely('comment hint', async () => {
      const post = await this.prisma.post.findUnique({ where: { id: e.postId } });
      if (post) this.hub.sendToUsers(await this.members(post.groupId), { t: 'comments', g: post.groupId, p: post.id });
    });
  }
  @OnEvent(CREW_EVENTS.LIKE_CREATED)
  onLike(e: LikeCreated) {
    return this.safely('like hint', async () => {
      const post = await this.prisma.post.findUnique({ where: { id: e.postId } });
      if (post) this.hub.sendToUsers(await this.members(post.groupId), { t: 'feed', g: post.groupId });
    });
  }
  /** A miss of someone who does not share misses is hidden from the group: a hint to the others would give it away. */
  @OnEvent(CREW_EVENTS.ACTIVITY_STORED)
  onActivity(e: ActivityStored) {
    return this.safely('activity hint', async () => this.feedChangedAround(e.userId, e.isMiss && !(await this.sharesMisses(e.userId))));
  }
  @OnEvent(CREW_EVENTS.CHEER_CREATED)
  onCheer(e: CheerCreated) { return this.safely('cheer hint', () => this.feedChangedAround(e.ownerId)); }
  /** A post, like or comment was removed: the group's feed (and that post's comments) must refresh. */
  @OnEvent(CREW_EVENTS.FEED_CHANGED)
  onFeedChanged(e: FeedChanged) {
    return this.safely('feed changed hint', async () => {
      const members = await this.members(e.groupId);
      this.hub.sendToUsers(members, { t: 'feed', g: e.groupId });
      if (e.postId) this.hub.sendToUsers(members, { t: 'comments', g: e.groupId, p: e.postId });
    });
  }
  @OnEvent(CREW_EVENTS.NOTIFICATIONS_CREATED)
  onNotifications(e: NotificationsCreated) {
    return this.safely('notification hint', async () => this.hub.sendToUsers(e.userIds, { t: 'notifications' }));
  }
}
