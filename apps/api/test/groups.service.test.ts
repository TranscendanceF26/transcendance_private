import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupsService, MAX_MEMBERS, MAX_OWNED_GROUPS } from '../src/social/groups/groups.service';
import { acceptedFriends, createFakeDb, id, mkUser } from './helpers/fake-db';

// 1 Alex (owner in most tests), 2 Nora, 3 Sam, 4 Inès (not a friend of anyone), 5 Léa (pending friend of Alex)
const [ALEX, NORA, SAM, INES, LEA] = [id(1), id(2), id(3), id(4), id(5)];

function setup() {
  const db = createFakeDb({
    users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Inès'), mkUser(5, 'Léa')],
    friendships: [acceptedFriends(ALEX, NORA), acceptedFriends(ALEX, SAM), { userLowId: ALEX, userHighId: LEA, requesterId: ALEX, status: 'PENDING' }],
  });
  const photos = { remove: vi.fn(async () => undefined), save: vi.fn(), read: vi.fn() };
  return { db, photos, svc: new GroupsService(db as never, photos as never) };
}

describe('GroupsService', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => { s = setup(); });
  const members = (groupId: string) => s.db.tables.groupMember.filter((m: any) => m.groupId === groupId);

  describe('create', () => {
    it('makes the creator the owner and adds the chosen friends as members', async () => {
      const g = await s.svc.create(ALEX, { name: '42 Crew', memberIds: [NORA, SAM] });
      expect(g).toMatchObject({ name: '42 Crew', role: 'OWNER', memberCount: 3 });
      expect(members(g.id).map((m: any) => [m.userId, m.role]).sort()).toEqual([[ALEX, 'OWNER'], [NORA, 'MEMBER'], [SAM, 'MEMBER']].sort());
    });
    it('only accepts friends: a stranger or a pending request is refused', async () => {
      await expect(s.svc.create(ALEX, { name: 'x1', memberIds: [INES] })).rejects.toThrow('You can only add your friends.');
      await expect(s.svc.create(ALEX, { name: 'x1', memberIds: [LEA] })).rejects.toBeInstanceOf(BadRequestException);
      await expect(s.svc.create(ALEX, { name: 'x1', memberIds: [NORA, INES] })).rejects.toBeInstanceOf(BadRequestException);
      expect(s.db.tables.group).toHaveLength(0);
    });
    it('refuses to add yourself, and ignores a friend listed twice', async () => {
      await expect(s.svc.create(ALEX, { name: 'x1', memberIds: [ALEX, NORA] })).rejects.toBeInstanceOf(BadRequestException);
      const g = await s.svc.create(ALEX, { name: 'x1', memberIds: [NORA, NORA] });
      expect(g.memberCount).toBe(2);
    });
    it(`limits a person to ${MAX_OWNED_GROUPS} owned groups`, async () => {
      for (let i = 0; i < MAX_OWNED_GROUPS; i++) await s.svc.create(ALEX, { name: `group ${i}`, memberIds: [NORA] });
      await expect(s.svc.create(ALEX, { name: 'one too many', memberIds: [NORA] })).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('list and get', () => {
    it('lists only my groups, with my role and the member count', async () => {
      const mine = await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA] });
      await s.db.group.create({ data: { name: 'Not mine', members: { create: [{ userId: SAM, role: 'OWNER' }, { userId: INES }] } } });
      expect(await s.svc.list(ALEX)).toEqual([{ id: mine.id, name: 'Mine', role: 'OWNER', memberCount: 2 }]);
      expect((await s.svc.list(NORA))[0]).toMatchObject({ name: 'Mine', role: 'MEMBER' });
      expect(await s.svc.list(INES)).toHaveLength(1);
    });
    it('shows the members (oldest first) without any email', async () => {
      const g = await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA] });
      const view = await s.svc.get(NORA, g.id);
      expect(view.members.map((m) => m.displayName)).toEqual(['Alex', 'Nora']);
      expect(Object.keys(view.members[0]!).sort()).toEqual(['avatarUrl', 'displayName', 'id', 'role']);
    });
    it('answers "not found" to someone outside the group', async () => {
      const g = await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA] });
      await expect(s.svc.get(SAM, g.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.svc.get(SAM, id(999))).rejects.toBeInstanceOf(NotFoundException); // same answer as a group that does not exist
    });
  });

  describe('owner-only actions', () => {
    let gid: string;
    beforeEach(async () => { gid = (await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA] })).id; });

    it('rename: the owner can, a member or a stranger cannot', async () => {
      await s.svc.rename(ALEX, gid, 'Renamed');
      expect(s.db.tables.group[0].name).toBe('Renamed');
      await expect(s.svc.rename(NORA, gid, 'Hacked')).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.svc.rename(SAM, gid, 'Hacked')).rejects.toBeInstanceOf(NotFoundException);
      expect(s.db.tables.group[0].name).toBe('Renamed');
    });

    it('addMembers: friends only, duplicates ignored, owner only', async () => {
      await s.svc.addMembers(ALEX, gid, [SAM, NORA]);
      expect(members(gid)).toHaveLength(3);
      await expect(s.svc.addMembers(ALEX, gid, [INES])).rejects.toThrow('You can only add your friends.');
      await expect(s.svc.addMembers(NORA, gid, [SAM])).rejects.toBeInstanceOf(NotFoundException);
    });
    it(`addMembers: stops at ${MAX_MEMBERS} members`, async () => {
      for (let i = 0; i < MAX_MEMBERS - 2; i++) s.db.tables.groupMember.push({ groupId: gid, userId: id(100 + i), role: 'MEMBER', joinedAt: new Date() });
      await expect(s.svc.addMembers(ALEX, gid, [SAM])).rejects.toThrow(`A group has ${MAX_MEMBERS} members at most.`);
      expect(members(gid)).toHaveLength(MAX_MEMBERS); // unchanged: nobody was added
    });

    it('removeMember: owner removes someone; not themselves; members cannot', async () => {
      await expect(s.svc.removeMember(ALEX, gid, ALEX)).rejects.toBeInstanceOf(BadRequestException);
      await expect(s.svc.removeMember(NORA, gid, ALEX)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.svc.removeMember(ALEX, gid, SAM)).rejects.toBeInstanceOf(NotFoundException); // not in the group
      await s.svc.removeMember(ALEX, gid, NORA);
      expect(members(gid).map((m: any) => m.userId)).toEqual([ALEX]);
    });

    it('delete: owner only, and it removes the posts and their photos', async () => {
      const withPhoto = await s.db.post.create({ data: { groupId: gid, authorId: NORA, body: 'x', hasPhoto: true } });
      await expect(s.svc.delete(NORA, gid)).rejects.toBeInstanceOf(NotFoundException);
      await s.svc.delete(ALEX, gid);
      expect(s.db.tables.group).toHaveLength(0);
      expect(s.db.tables.groupMember).toHaveLength(0);
      expect(s.db.tables.post).toHaveLength(0);
      expect(s.photos.remove).toHaveBeenCalledWith([withPhoto.id]);
    });
  });

  describe('leave', () => {
    it('a member leaves and the group goes on', async () => {
      const g = await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA, SAM] });
      await s.svc.leave(NORA, g.id);
      expect(members(g.id).map((m: any) => m.userId).sort()).toEqual([ALEX, SAM].sort());
    });
    it('the owner leaves: the longest-standing member becomes the owner', async () => {
      const g = await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA, SAM] });
      await s.svc.leave(ALEX, g.id);
      const left = members(g.id);
      expect(left.map((m: any) => m.userId)).not.toContain(ALEX);
      expect(left.filter((m: any) => m.role === 'OWNER')).toHaveLength(1);
      expect(left.find((m: any) => m.role === 'OWNER').userId).toBe(NORA); // joined before Sam (same creation, listed first)
    });
    it('the last person out deletes the group and its photos', async () => {
      const g = await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA] });
      const p = await s.db.post.create({ data: { groupId: g.id, authorId: ALEX, hasPhoto: true } });
      await s.svc.leave(NORA, g.id);
      await s.svc.leave(ALEX, g.id);
      expect(s.db.tables.group).toHaveLength(0);
      expect(s.photos.remove).toHaveBeenLastCalledWith([p.id]);
    });
    it('someone who is not in the group gets "not found"', async () => {
      const g = await s.svc.create(ALEX, { name: 'Mine', memberIds: [NORA] });
      await expect(s.svc.leave(SAM, g.id)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
