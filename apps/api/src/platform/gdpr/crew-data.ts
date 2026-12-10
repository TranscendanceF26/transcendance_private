// Owned by platform. STUB until crew registers its UserDataProvider (docs/contracts.md): what crew's tables hold about a
// user, read only, so the export is complete, and the files crew keeps on disk, so the deletion is too (the rows go
// with the user row, by cascade). Other people appear by first name only, never by email.
import { PostPhotoStore } from '../../social/groups/post-photo.store';
import { AvatarService } from '../../social/settings/avatar.service';
import type { PrismaService } from '../prisma.service';

/** Deletes the user's avatar and the photos of their posts, with crew's own storage code. Before the user row goes. */
export async function deleteCrewFiles(db: PrismaService, userId: string): Promise<void> {
  const photos = await db.post.findMany({ where: { authorId: userId, hasPhoto: true }, select: { id: true } });
  await new PostPhotoStore().remove(photos.map((p) => p.id));
  await new AvatarService(db).clear(userId);
}

export async function crewData(db: PrismaService, userId: string): Promise<Record<string, unknown>> {
  const person = { select: { id: true, displayName: true } } as const;
  const [friendships, groups, posts, comments, likes] = await Promise.all([
    db.friendship.findMany({ where: { OR: [{ userLowId: userId }, { userHighId: userId }] }, include: { low: person, high: person }, orderBy: { createdAt: 'asc' } }),
    db.groupMember.findMany({ where: { userId }, select: { role: true, joinedAt: true, group: { select: { name: true } } }, orderBy: { joinedAt: 'asc' } }),
    db.post.findMany({ where: { authorId: userId }, select: { body: true, hasPhoto: true, recipeName: true, workout: true, createdAt: true, group: { select: { name: true } } }, orderBy: { createdAt: 'asc' } }),
    db.postComment.findMany({ where: { authorId: userId }, select: { body: true, createdAt: true }, orderBy: { createdAt: 'asc' } }),
    db.postLike.findMany({ where: { userId }, select: { createdAt: true }, orderBy: { createdAt: 'asc' } }),
  ]);
  return {
    friends: friendships.map((f) => ({
      friend: (f.userLowId === userId ? f.high : f.low).displayName,
      status: f.status,
      requestedByMe: f.requesterId === userId,
      createdAt: f.createdAt,
      acceptedAt: f.acceptedAt,
    })),
    groups: groups.map((g) => ({ group: g.group.name, role: g.role, joinedAt: g.joinedAt })),
    posts: posts.map(({ group, ...p }) => ({ group: group.name, ...p })),
    comments,
    likes,
  };
}
