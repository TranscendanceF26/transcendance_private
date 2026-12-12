// Owned by crew. The group feed: posts and automatic activity of the members, newest first, one cursor for both.
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../platform/prisma.service';
import { GroupsService } from '../groups/groups.service';
import { PostsService, type AuthorView, type FeedPost } from '../groups/posts.service';

export interface FeedEvent {
  id: string; kind: 'event'; groupId: string;
  ev: 'done' | 'miss' | 'info';
  author: AuthorView; at: string; text: string;
  cheers: number; cheeredByMe: boolean; canCheer: boolean;
}
export type FeedItem = FeedPost | FeedEvent;

const DONE_KINDS = new Set(['workout_done', 'meals_on_target', 'steps_target_hit']);
const authorSelect = { id: true, displayName: true, avatarUrl: true } as const;

export const encodeCursor = (at: string, id: string) => `${at}|${id}`;
export function decodeCursor(c: string | undefined): { at: Date; id: string } | undefined {
  if (!c) return undefined;
  const i = c.indexOf('|');
  const at = new Date(c.slice(0, i));
  if (i < 1 || Number.isNaN(at.getTime()) || i === c.length - 1) throw new BadRequestException('Invalid cursor.');
  return { at, id: c.slice(i + 1) };
}

@Injectable()
export class FeedService {
  constructor(private readonly prisma: PrismaService, private readonly groups: GroupsService, private readonly posts: PostsService) {}

  async feed(me: string, groupId: string, q: { author?: string; cursor?: string; kind: 'all' | 'post' | 'event'; limit: number }): Promise<{ items: FeedItem[]; nextCursor: string | null }> {
    await this.groups.requireMember(me, groupId);
    const before = decodeCursor(q.cursor);
    const take = q.limit + 1;
    const members = (await this.prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } })).map((m) => m.userId);

    const [posts, events] = await Promise.all([
      q.kind === 'event' ? [] : this.posts.listPosts(me, groupId, { author: q.author, before, take }),
      q.kind === 'post' ? [] : this.events(me, groupId, members, { author: q.author, before, take }),
    ]);
    const merged = ([...posts, ...events] as FeedItem[]).sort((a, b) => (a.at === b.at ? (a.id < b.id ? 1 : -1) : a.at < b.at ? 1 : -1));
    const page = merged.slice(0, q.limit);
    const last = page[page.length - 1];
    return { items: page, nextCursor: merged.length > q.limit && last ? encodeCursor(last.at, last.id) : null };
  }

  /** Activity of the group's members. A miss is shown only if its owner shares missed targets (you always see your own). */
  private async events(me: string, groupId: string, members: string[], q: { author?: string; before?: { at: Date; id: string }; take: number }): Promise<FeedEvent[]> {
    const authorIds = q.author ? members.filter((m) => m === q.author) : members;
    if (!authorIds.length) return [];
    const sharers = (await this.prisma.user.findMany({ where: { id: { in: members }, shareMisses: true }, select: { id: true } })).map((u) => u.id);
    const rows = await this.prisma.activityItem.findMany({
      where: {
        userId: { in: authorIds },
        AND: [
          { OR: [{ isMiss: false }, { userId: { in: [...sharers, me] } }] },
          ...(q.before ? [{ OR: [{ at: { lt: q.before.at } }, { at: q.before.at, id: { lt: q.before.id } }] }] : []),
        ],
      },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: q.take,
    });
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [users, counts, mine] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: authorSelect }),
      this.prisma.activityCheer.groupBy({ by: ['itemId'], where: { itemId: { in: ids } }, _count: { _all: true } }),
      this.prisma.activityCheer.findMany({ where: { itemId: { in: ids }, userId: me } }),
    ]);
    return rows.map((r): FeedEvent => ({
      id: r.id, kind: 'event', groupId,
      ev: r.isMiss ? 'miss' : DONE_KINDS.has(r.kind) ? 'done' : 'info',
      author: users.find((u) => u.id === r.userId) ?? { id: r.userId, displayName: '', avatarUrl: null },
      at: r.at.toISOString(), text: r.label,
      cheers: counts.find((c) => c.itemId === r.id)?._count._all ?? 0,
      cheeredByMe: mine.some((m) => m.itemId === r.id),
      canCheer: r.userId !== me,
    }));
  }
}
