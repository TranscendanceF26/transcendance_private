// Owned by crew. Groups: create (with friends), rename, add/remove members, leave, delete.
// A non-member always gets "not found", never "forbidden": the existence of a group is not revealed.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../platform/prisma.service';
import { PostPhotoStore } from './post-photo.store';

export const MAX_MEMBERS = 30;
export const MAX_OWNED_GROUPS = 10;

export interface GroupView { id: string; name: string; role: 'OWNER' | 'MEMBER'; memberCount: number }
export interface MemberView { id: string; displayName: string; avatarUrl: string | null; role: 'OWNER' | 'MEMBER' }

@Injectable()
export class GroupsService {
  constructor(private readonly prisma: PrismaService, private readonly photos: PostPhotoStore) {}

  /** Throws "not found" unless `me` is in the group. Returns their role. */
  async requireMember(me: string, groupId: string): Promise<'OWNER' | 'MEMBER'> {
    const m = await this.prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: me } } });
    if (!m) throw new NotFoundException('Group not found.');
    return m.role;
  }
  private async requireOwner(me: string, groupId: string) {
    if ((await this.requireMember(me, groupId)) !== 'OWNER') throw new NotFoundException('Group not found.'); // members cannot even tell it is an owner-only action
  }

  /** You can only add people who are your friends. */
  private async assertFriends(me: string, ids: string[]) {
    const unique = [...new Set(ids)];
    if (unique.includes(me)) throw new BadRequestException("You are already in the group.");
    const rows = await this.prisma.friendship.findMany({
      where: { status: 'ACCEPTED', OR: [{ userLowId: me, userHighId: { in: unique } }, { userHighId: me, userLowId: { in: unique } }] },
    });
    const friends = new Set(rows.map((r) => (r.userLowId === me ? r.userHighId : r.userLowId)));
    if (unique.some((id) => !friends.has(id))) throw new BadRequestException('You can only add your friends.');
    return unique;
  }

  async create(me: string, input: { name: string; memberIds: string[] }): Promise<GroupView> {
    const ids = await this.assertFriends(me, input.memberIds);
    if ((await this.prisma.groupMember.count({ where: { userId: me, role: 'OWNER' } })) >= MAX_OWNED_GROUPS) {
      throw new BadRequestException(`You can own ${MAX_OWNED_GROUPS} groups at most.`);
    }
    const g = await this.prisma.group.create({
      data: { name: input.name, members: { create: [{ userId: me, role: 'OWNER' }, ...ids.map((userId) => ({ userId, role: 'MEMBER' as const }))] } },
    });
    return { id: g.id, name: g.name, role: 'OWNER', memberCount: ids.length + 1 };
  }

  async list(me: string): Promise<GroupView[]> {
    const mine = await this.prisma.groupMember.findMany({ where: { userId: me }, orderBy: { joinedAt: 'asc' } });
    if (!mine.length) return [];
    const ids = mine.map((m) => m.groupId);
    const [groups, counts] = await Promise.all([
      this.prisma.group.findMany({ where: { id: { in: ids } } }),
      this.prisma.groupMember.groupBy({ by: ['groupId'], where: { groupId: { in: ids } }, _count: { _all: true } }),
    ]);
    return mine.flatMap((m) => {
      const g = groups.find((x) => x.id === m.groupId);
      return g ? [{ id: g.id, name: g.name, role: m.role, memberCount: counts.find((c) => c.groupId === g.id)?._count._all ?? 1 }] : [];
    });
  }

  async get(me: string, groupId: string): Promise<GroupView & { members: MemberView[] }> {
    const role = await this.requireMember(me, groupId);
    const [g, members] = await Promise.all([
      this.prisma.group.findUnique({ where: { id: groupId } }),
      this.prisma.groupMember.findMany({ where: { groupId }, orderBy: { joinedAt: 'asc' } }),
    ]);
    if (!g) throw new NotFoundException('Group not found.');
    const users = await this.prisma.user.findMany({ where: { id: { in: members.map((m) => m.userId) } }, select: { id: true, displayName: true, avatarUrl: true } });
    const view = members.flatMap((m) => {
      const u = users.find((x) => x.id === m.userId);
      return u ? [{ id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl, role: m.role }] : []; // never an email
    });
    return { id: g.id, name: g.name, role, memberCount: view.length, members: view };
  }

  async rename(me: string, groupId: string, name: string): Promise<void> {
    await this.requireOwner(me, groupId);
    await this.prisma.group.update({ where: { id: groupId }, data: { name } });
  }

  async addMembers(me: string, groupId: string, memberIds: string[]): Promise<void> {
    await this.requireOwner(me, groupId);
    const ids = await this.assertFriends(me, memberIds);
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.groupMember.findMany({ where: { groupId }, select: { userId: true } });
      const fresh = ids.filter((id) => !current.some((c) => c.userId === id));
      if (current.length + fresh.length > MAX_MEMBERS) throw new BadRequestException(`A group has ${MAX_MEMBERS} members at most.`);
      if (fresh.length) await tx.groupMember.createMany({ data: fresh.map((userId) => ({ groupId, userId, role: 'MEMBER' as const })), skipDuplicates: true });
    });
  }

  async removeMember(me: string, groupId: string, userId: string): Promise<void> {
    await this.requireOwner(me, groupId);
    if (userId === me) throw new BadRequestException('Use "Leave group" to leave.');
    const r = await this.prisma.groupMember.deleteMany({ where: { groupId, userId } });
    if (r.count !== 1) throw new NotFoundException('Member not found.');
  }

  /** Leaving as the owner hands the group to the member who has been there longest; the last one out deletes it. */
  async leave(me: string, groupId: string): Promise<void> {
    let removedPosts: string[] = [];
    await this.prisma.$transaction(async (tx) => {
      const mine = await tx.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: me } } });
      if (!mine) throw new NotFoundException('Group not found.');
      const next = await tx.groupMember.findMany({ where: { groupId, userId: { not: me } }, orderBy: { joinedAt: 'asc' }, take: 1 });
      if (!next[0]) {
        removedPosts = (await tx.post.findMany({ where: { groupId, hasPhoto: true }, select: { id: true } })).map((p) => p.id);
        await tx.group.delete({ where: { id: groupId } });
        return;
      }
      if (mine.role === 'OWNER') await tx.groupMember.update({ where: { groupId_userId: { groupId, userId: next[0].userId } }, data: { role: 'OWNER' } });
      await tx.groupMember.delete({ where: { groupId_userId: { groupId, userId: me } } });
    });
    await this.photos.remove(removedPosts);
  }

  async delete(me: string, groupId: string): Promise<void> {
    await this.requireOwner(me, groupId);
    const withPhotos = (await this.prisma.post.findMany({ where: { groupId, hasPhoto: true }, select: { id: true } })).map((p) => p.id);
    await this.prisma.group.delete({ where: { id: groupId } }); // members, posts, likes, comments go with it
    await this.photos.remove(withPhotos);
  }
}
