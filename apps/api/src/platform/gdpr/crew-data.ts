// Owned by platform. STUB until crew registers its UserDataProvider (docs/contracts.md): what crew's tables hold about a
// user, read only, so the export is complete. The deletion needs nothing here: deleting the user row cascades them.
// Other people appear by first name only, never by email.
import type { PrismaService } from '../prisma.service';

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
