// Owned by crew. Posts (a message to a group), the group feed, likes and comments.
// Every call first checks that the caller is a member of the post's group: no member, no access.
import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { LoginLimiter } from '../../auth/login-limiter';
import { PrismaService } from '../../platform/prisma.service';
import type { PostFields } from './groups.schemas';
import { GroupsService } from './groups.service';
import { PostPhotoStore, processPostPhoto } from './post-photo.store';
import { CREW_EVENTS } from '../notifications/notification.events';

export interface AuthorView { id: string; displayName: string; avatarUrl: string | null }
export interface FeedPost {
  id: string; kind: 'post'; groupId: string; author: AuthorView; at: string;
  text: string | null; photoUrl: string | null;
  recipe: { id: string; name: string } | null;
  workout: { name: string; stats: string[]; best?: string } | null;
  likes: number; likedByMe: boolean; commentCount: number;
}
export interface CommentView { id: string; author: AuthorView; at: string; text: string }

const authorSelect = { id: true, displayName: true, avatarUrl: true } as const;

@Injectable()
export class PostsService {
  private readonly postLimiter = new LoginLimiter(20, 60 * 60_000); // 20 posts an hour per user (it counts calls here)

  constructor(
    private readonly prisma: PrismaService, private readonly groups: GroupsService, private readonly photos: PostPhotoStore,
    @Optional() private readonly events?: EventEmitter2,
  ) {}

  /** The post and the caller's role, or "not found" when the post does not exist or the caller is not in its group. */
  private async access(me: string, postId: string) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found.');
    const m = await this.prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: post.groupId, userId: me } } });
    if (!m) throw new NotFoundException('Post not found.');
    return { post, role: m.role };
  }

  async create(me: string, groupId: string, f: PostFields, photo?: Buffer): Promise<{ id: string }> {
    await this.groups.requireMember(me, groupId);
    if (!f.text && !photo && !f.recipeId && !f.workout) throw new BadRequestException('Write something or add a photo.');
    if (this.postLimiter.isBlocked(me)) throw new HttpException('You are posting a lot. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    const processed = photo ? await processPostPhoto(photo) : null; // before anything is stored: a bad image creates nothing
    this.postLimiter.recordFailure(me);
    const post = await this.prisma.post.create({
      data: { groupId, authorId: me, body: f.text || null, hasPhoto: !!processed, recipeId: f.recipeId ?? null, recipeName: f.recipeName ?? null, workout: f.workout ?? undefined },
    });
    if (processed) {
      try { await this.photos.save(post.id, processed); } catch (e) { await this.prisma.post.delete({ where: { id: post.id } }); throw e; }
    }
    this.events?.emit(CREW_EVENTS.POST_CREATED, { postId: post.id, groupId, authorId: me, hasPhoto: !!processed });
    return { id: post.id };
  }

  /**
   * One page of posts of a group, newest first, strictly before `before` (time + id, so equal timestamps never skip or repeat).
   * The caller (FeedService) has already checked that the user is a member.
   */
  async listPosts(me: string, groupId: string, q: { author?: string; before?: { at: Date; id: string }; take: number }): Promise<FeedPost[]> {
    const rows = await this.prisma.post.findMany({
      where: {
        groupId,
        ...(q.author ? { authorId: q.author } : {}),
        ...(q.before ? { OR: [{ createdAt: { lt: q.before.at } }, { createdAt: q.before.at, id: { lt: q.before.id } }] } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.take,
    });
    const ids = rows.map((p) => p.id);
    if (!ids.length) return [];
    const [authors, likeCounts, mine, commentCounts] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((p) => p.authorId))] } }, select: authorSelect }),
      this.prisma.postLike.groupBy({ by: ['postId'], where: { postId: { in: ids } }, _count: { _all: true } }),
      this.prisma.postLike.findMany({ where: { postId: { in: ids }, userId: me } }),
      this.prisma.postComment.groupBy({ by: ['postId'], where: { postId: { in: ids } }, _count: { _all: true } }),
    ]);
    return rows.map((p): FeedPost => ({
      id: p.id, kind: 'post', groupId: p.groupId,
      author: authors.find((a) => a.id === p.authorId) ?? { id: p.authorId, displayName: '', avatarUrl: null },
      at: p.createdAt.toISOString(), text: p.body, photoUrl: p.hasPhoto ? `/api/posts/${p.id}/photo` : null,
      recipe: p.recipeId && p.recipeName ? { id: p.recipeId, name: p.recipeName } : null,
      workout: (p.workout as FeedPost['workout']) ?? null,
      likes: likeCounts.find((c) => c.postId === p.id)?._count._all ?? 0,
      likedByMe: mine.some((l) => l.postId === p.id),
      commentCount: commentCounts.find((c) => c.postId === p.id)?._count._all ?? 0,
    }));
  }

  /** The author deletes their post; the group owner can delete anyone's (moderation). */
  async delete(me: string, postId: string): Promise<void> {
    const { post, role } = await this.access(me, postId);
    if (post.authorId !== me && role !== 'OWNER') throw new NotFoundException('Post not found.');
    await this.prisma.post.delete({ where: { id: postId } });
    if (post.hasPhoto) await this.photos.remove([postId]);
    this.events?.emit(CREW_EVENTS.FEED_CHANGED, { groupId: post.groupId, postId });
  }

  async photo(me: string, postId: string): Promise<Buffer> {
    const { post } = await this.access(me, postId);
    const bytes = post.hasPhoto ? await this.photos.read(postId) : null;
    if (!bytes) throw new NotFoundException('Photo not found.');
    return bytes;
  }

  /** Idempotent: liking twice, or two clicks at once, is still one like (primary key postId+userId). */
  async like(me: string, postId: string): Promise<void> {
    await this.access(me, postId);
    const r = await this.prisma.postLike.createMany({ data: [{ postId, userId: me }], skipDuplicates: true });
    if (r.count === 1) this.events?.emit(CREW_EVENTS.LIKE_CREATED, { postId, userId: me }); // only the first like notifies
  }
  async unlike(me: string, postId: string): Promise<void> {
    const { post } = await this.access(me, postId);
    const r = await this.prisma.postLike.deleteMany({ where: { postId, userId: me } });
    if (r.count > 0) this.events?.emit(CREW_EVENTS.FEED_CHANGED, { groupId: post.groupId });
  }

  async comments(me: string, postId: string): Promise<CommentView[]> {
    await this.access(me, postId);
    const rows = await this.prisma.postComment.findMany({ where: { postId }, orderBy: { createdAt: 'asc' }, take: 200 });
    const authors = await this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.authorId))] } }, select: authorSelect });
    return rows.map((r) => ({ id: r.id, at: r.createdAt.toISOString(), text: r.body, author: authors.find((a) => a.id === r.authorId) ?? { id: r.authorId, displayName: '', avatarUrl: null } }));
  }

  async comment(me: string, postId: string, text: string): Promise<{ id: string }> {
    await this.access(me, postId);
    const c = await this.prisma.postComment.create({ data: { postId, authorId: me, body: text } });
    this.events?.emit(CREW_EVENTS.COMMENT_CREATED, { postId, commentId: c.id, authorId: me });
    return { id: c.id };
  }

  /** The comment's author, or the group owner. */
  async deleteComment(me: string, commentId: string): Promise<void> {
    const c = await this.prisma.postComment.findUnique({ where: { id: commentId } });
    if (!c) throw new NotFoundException('Comment not found.');
    const { post, role } = await this.access(me, c.postId);
    if (c.authorId !== me && role !== 'OWNER') throw new NotFoundException('Comment not found.');
    await this.prisma.postComment.delete({ where: { id: commentId } });
    this.events?.emit(CREW_EVENTS.FEED_CHANGED, { groupId: post.groupId, postId: c.postId });
  }
}
