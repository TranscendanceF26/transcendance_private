import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupsService } from '../src/social/groups/groups.service';
import { PostsService } from '../src/social/groups/posts.service';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM, OUT] = [id(1), id(2), id(3), id(4)]; // Alex owns, Nora and Sam are members, OUT is in no group

async function setup() {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Out')] });
  const g = await db.group.create({ data: { name: 'Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }, { userId: SAM }] } } });
  const other = await db.group.create({ data: { name: 'Elsewhere', members: { create: [{ userId: OUT, role: 'OWNER' }] } } });
  const photos = { save: vi.fn(async () => undefined), read: vi.fn(async () => Buffer.from('webp-bytes')), remove: vi.fn(async () => undefined) };
  const groups = new GroupsService(db as never, photos as never);
  return { db, photos, gid: g.id as string, otherGid: other.id as string, svc: new PostsService(db as never, groups, photos as never) };
}
const png = () => sharp({ create: { width: 800, height: 600, channels: 3, background: '#c33' } }).png().toBuffer();

describe('PostsService', () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => { s = await setup(); });

  describe('create', () => {
    it('lets a member post text', async () => {
      const { id: pid } = await s.svc.create(NORA, s.gid, { text: 'Hip thrust record' });
      expect(s.db.tables.post.find((p: any) => p.id === pid)).toMatchObject({ groupId: s.gid, authorId: NORA, body: 'Hip thrust record', hasPhoto: false });
    });
    it('refuses someone outside the group, and creates nothing', async () => {
      await expect(s.svc.create(OUT, s.gid, { text: 'hi' })).rejects.toBeInstanceOf(NotFoundException);
      expect(s.db.tables.post).toHaveLength(0);
    });
    it('refuses an empty post', async () => {
      await expect(s.svc.create(NORA, s.gid, {})).rejects.toThrow('Write something or add a photo.');
    });
    it('keeps the "what I cooked" and "my workout" attachments', async () => {
      await s.svc.create(NORA, s.gid, { recipeId: 'fajita', recipeName: 'Fajita skillet' });
      await s.svc.create(NORA, s.gid, { workout: { name: 'Lower 2', stats: ['6 exercises', '64 min'], best: 'Hip thrust 105 kg × 8' } });
      const [cooked, wk] = s.db.tables.post;
      expect(cooked).toMatchObject({ recipeId: 'fajita', recipeName: 'Fajita skillet' });
      expect(wk.workout).toEqual({ name: 'Lower 2', stats: ['6 exercises', '64 min'], best: 'Hip thrust 105 kg × 8' });
    });
    it('stores a photo re-encoded as WebP and marks the post', async () => {
      const { id: pid } = await s.svc.create(NORA, s.gid, { text: 'prep' }, await png());
      expect(s.db.tables.post[0].hasPhoto).toBe(true);
      const [savedId, bytes] = s.photos.save.mock.calls[0] as unknown as [string, Buffer];
      expect(savedId).toBe(pid);
      expect((await sharp(bytes).metadata()).format).toBe('webp');
    });
    it('a bad image creates no post and saves nothing', async () => {
      await expect(s.svc.create(NORA, s.gid, { text: 'x' }, Buffer.from('<?php ?>'))).rejects.toBeInstanceOf(BadRequestException);
      expect(s.db.tables.post).toHaveLength(0);
      expect(s.photos.save).not.toHaveBeenCalled();
    });
    it('removes the post if the photo cannot be written', async () => {
      s.photos.save.mockRejectedValueOnce(new Error('disk full'));
      await expect(s.svc.create(NORA, s.gid, { text: 'x' }, await png())).rejects.toThrow('disk full');
      expect(s.db.tables.post).toHaveLength(0);
    });
    it('is limited to 20 posts an hour', async () => {
      for (let i = 0; i < 20; i++) await s.svc.create(NORA, s.gid, { text: `p${i}` });
      const err = await s.svc.create(NORA, s.gid, { text: 'one more' }).catch((e) => e);
      expect(err).toBeInstanceOf(HttpException);
      expect(err.getStatus()).toBe(429);
    });
  });

  describe('feed', () => {
    it('only for members, and never mixes groups', async () => {
      await s.svc.create(NORA, s.gid, { text: 'in crew' });
      await s.svc.create(OUT, s.otherGid, { text: 'elsewhere' });
      await expect(s.svc.feed(OUT, s.gid, { limit: 20 })).rejects.toBeInstanceOf(NotFoundException);
      const f = await s.svc.feed(ALEX, s.gid, { limit: 20 });
      expect(f.items.map((i) => i.text)).toEqual(['in crew']);
    });
    it('lists newest first, with a clean author and no email', async () => {
      await s.svc.create(NORA, s.gid, { text: 'first' });
      await s.svc.create(SAM, s.gid, { text: 'second' });
      const f = await s.svc.feed(ALEX, s.gid, { limit: 20 });
      expect(f.items.map((i) => i.text)).toEqual(['second', 'first']);
      expect(f.items[0]!.author).toEqual({ id: SAM, displayName: 'Sam', avatarUrl: null });
      expect(f.items[0]!.kind).toBe('post');
    });
    it('filters by author', async () => {
      await s.svc.create(NORA, s.gid, { text: 'n' });
      await s.svc.create(SAM, s.gid, { text: 's' });
      expect((await s.svc.feed(ALEX, s.gid, { limit: 20, author: SAM })).items.map((i) => i.text)).toEqual(['s']);
    });
    it('pages with a cursor', async () => {
      for (let i = 1; i <= 5; i++) await s.svc.create(NORA, s.gid, { text: `p${i}` });
      const a = await s.svc.feed(ALEX, s.gid, { limit: 2 });
      expect(a.items.map((i) => i.text)).toEqual(['p5', 'p4']);
      const b = await s.svc.feed(ALEX, s.gid, { limit: 2, cursor: a.nextCursor! });
      expect(b.items.map((i) => i.text)).toEqual(['p3', 'p2']);
      const c = await s.svc.feed(ALEX, s.gid, { limit: 2, cursor: b.nextCursor! });
      expect(c.items.map((i) => i.text)).toEqual(['p1']);
      expect(c.nextCursor).toBeNull();
    });
    it('counts likes and comments and knows what I liked; photos get a member-only url', async () => {
      const { id: pid } = await s.svc.create(NORA, s.gid, { text: 'x' }, await png());
      await s.svc.like(ALEX, pid);
      await s.svc.like(SAM, pid);
      await s.svc.comment(SAM, pid, 'nice');
      const [mine] = (await s.svc.feed(ALEX, s.gid, { limit: 20 })).items;
      expect(mine).toMatchObject({ likes: 2, likedByMe: true, commentCount: 1, photoUrl: `/api/posts/${pid}/photo` });
      expect((await s.svc.feed(NORA, s.gid, { limit: 20 })).items[0]!.likedByMe).toBe(false);
    });
    it('is empty for an empty group', async () => {
      expect(await s.svc.feed(ALEX, s.gid, { limit: 20 })).toEqual({ items: [], nextCursor: null });
    });
  });

  describe('likes', () => {
    let pid: string;
    beforeEach(async () => { pid = (await s.svc.create(NORA, s.gid, { text: 'x' })).id; });
    it('liking twice, or twice at once, is one like', async () => {
      await s.svc.like(ALEX, pid);
      await Promise.all([s.svc.like(ALEX, pid), s.svc.like(ALEX, pid)]);
      expect(s.db.tables.postLike).toHaveLength(1);
    });
    it('unlike removes only mine', async () => {
      await s.svc.like(ALEX, pid);
      await s.svc.like(SAM, pid);
      await s.svc.unlike(ALEX, pid);
      expect(s.db.tables.postLike.map((l: any) => l.userId)).toEqual([SAM]);
      await s.svc.unlike(ALEX, pid); // nothing left: still fine
    });
    it('a stranger cannot like or unlike', async () => {
      await expect(s.svc.like(OUT, pid)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.svc.unlike(OUT, pid)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('an unknown post is "not found"', async () => {
      await expect(s.svc.like(ALEX, id(999))).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('comments', () => {
    let pid: string;
    beforeEach(async () => { pid = (await s.svc.create(NORA, s.gid, { text: 'x' })).id; });
    it('members comment and read, oldest first, with authors', async () => {
      await s.svc.comment(SAM, pid, 'first');
      await s.svc.comment(ALEX, pid, 'second');
      const list = await s.svc.comments(NORA, pid);
      expect(list.map((c) => [c.author.displayName, c.text])).toEqual([['Sam', 'first'], ['Alex', 'second']]);
    });
    it('strangers can neither read nor write', async () => {
      await expect(s.svc.comments(OUT, pid)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.svc.comment(OUT, pid, 'hi')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('the author or the group owner can delete a comment, another member cannot', async () => {
      const { id: cid } = await s.svc.comment(SAM, pid, 'mine');
      await expect(s.svc.deleteComment(NORA, cid)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.svc.deleteComment(OUT, cid)).rejects.toBeInstanceOf(NotFoundException);
      await s.svc.deleteComment(SAM, cid);
      const { id: c2 } = await s.svc.comment(SAM, pid, 'again');
      await s.svc.deleteComment(ALEX, c2); // owner moderates
      expect(s.db.tables.postComment).toHaveLength(0);
    });
  });

  describe('delete and photo', () => {
    it('the author can delete their post, a plain member cannot, the owner can', async () => {
      const a = await s.svc.create(NORA, s.gid, { text: 'a' });
      await expect(s.svc.delete(SAM, a.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(s.svc.delete(OUT, a.id)).rejects.toBeInstanceOf(NotFoundException);
      await s.svc.delete(NORA, a.id);
      const b = await s.svc.create(NORA, s.gid, { text: 'b' });
      await s.svc.delete(ALEX, b.id);
      expect(s.db.tables.post).toHaveLength(0);
    });
    it('deleting a post with a photo deletes the file and its likes and comments', async () => {
      const { id: pid } = await s.svc.create(NORA, s.gid, { text: 'x' }, await png());
      await s.svc.like(ALEX, pid);
      await s.svc.comment(ALEX, pid, 'c');
      await s.svc.delete(NORA, pid);
      expect(s.photos.remove).toHaveBeenCalledWith([pid]);
      expect(s.db.tables.postLike).toHaveLength(0);
      expect(s.db.tables.postComment).toHaveLength(0);
    });
    it('only group members can read the photo', async () => {
      const { id: pid } = await s.svc.create(NORA, s.gid, { text: 'x' }, await png());
      expect((await s.svc.photo(SAM, pid)).length).toBeGreaterThan(0);
      await expect(s.svc.photo(OUT, pid)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('a post without a photo has no photo to read', async () => {
      const { id: pid } = await s.svc.create(NORA, s.gid, { text: 'x' });
      await expect(s.svc.photo(SAM, pid)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
