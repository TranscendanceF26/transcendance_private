import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedService } from '../src/social/activities/feed.service';
import { GroupsService } from '../src/social/groups/groups.service';
import { PostsService } from '../src/social/groups/posts.service';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM, OUT] = [id(1), id(2), id(3), id(4)];
const B = Date.UTC(2026, 11, 9, 12, 0, 0);
const at = (minAgo: number) => new Date(B - minAgo * 60_000);

async function setup() {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Out')] });
  const g = await db.group.create({ data: { name: 'Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }, { userId: SAM }] } } });
  const o = await db.group.create({ data: { name: 'Elsewhere', members: { create: [{ userId: OUT, role: 'OWNER' }] } } });
  const photos = { save: vi.fn(), read: vi.fn(), remove: vi.fn() };
  const groups = new GroupsService(db as never, photos as never);
  const posts = new PostsService(db as never, groups, photos as never);
  const feed = new FeedService(db as never, groups, posts);
  const post = (authorId: string, body: string, minAgo: number, groupId = g.id) => db.post.create({ data: { groupId, authorId, body, createdAt: at(minAgo) } });
  let n = 0;
  const event = (userId: string, minAgo: number, label: string, over: Record<string, unknown> = {}) =>
    db.activityItem.create({ data: { id: `e${++n}`, userId, at: at(minAgo), kind: 'workout_done', label, isMiss: false, ...over } });
  const q = (over: Record<string, unknown> = {}) => ({ kind: 'all' as const, limit: 20, ...over });
  return { db, gid: g.id as string, otherGid: o.id as string, feed, posts, post, event, q };
}
const texts = (r: { items: any[] }) => r.items.map((i) => i.text);

describe('FeedService', () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => { s = await setup(); });

  it('answers "not found" to someone outside the group', async () => {
    await expect(s.feed.feed(OUT, s.gid, s.q())).rejects.toBeInstanceOf(NotFoundException);
  });
  it('is empty for an empty group', async () => {
    expect(await s.feed.feed(ALEX, s.gid, s.q())).toEqual({ items: [], nextCursor: null });
  });

  it('mixes posts and automatic activity, newest first', async () => {
    await s.post(NORA, 'post at 30', 30);
    await s.event(SAM, 10, 'finished Upper 2');
    await s.post(SAM, 'post at 5', 5);
    await s.event(NORA, 60, 'hit the step target');
    const r = await s.feed.feed(ALEX, s.gid, s.q());
    expect(r.items.map((i) => i.kind)).toEqual(['post', 'event', 'post', 'event']);
    expect(r.items.map((i) => i.at)).toEqual([...r.items.map((i) => i.at)].sort().reverse());
  });

  it('filters on posts only or activity only', async () => {
    await s.post(NORA, 'p', 10);
    await s.event(SAM, 20, 'finished Lower 2');
    expect((await s.feed.feed(ALEX, s.gid, s.q({ kind: 'post' }))).items.map((i) => i.kind)).toEqual(['post']);
    expect((await s.feed.feed(ALEX, s.gid, s.q({ kind: 'event' }))).items.map((i) => i.kind)).toEqual(['event']);
  });

  it('filters on one person, for both kinds', async () => {
    await s.post(NORA, 'n post', 10);
    await s.post(SAM, 's post', 11);
    await s.event(NORA, 12, 'n event');
    await s.event(SAM, 13, 's event');
    const r = await s.feed.feed(ALEX, s.gid, s.q({ author: NORA }));
    expect(r.items.map((i: any) => i.author.id)).toEqual([NORA, NORA]);
    expect((await s.feed.feed(ALEX, s.gid, s.q({ author: OUT }))).items).toEqual([]); // not a member
  });

  it('never shows other groups\' posts or the activity of non-members', async () => {
    await s.post(OUT, 'elsewhere', 5, s.otherGid);
    await s.event(OUT, 5, 'out did a workout');
    await s.post(NORA, 'mine', 6);
    expect(texts(await s.feed.feed(ALEX, s.gid, s.q()))).toEqual(['mine']);
  });

  describe('missed targets', () => {
    beforeEach(async () => {
      await s.event(NORA, 10, 'followed 0 of 3 meals yesterday', { kind: 'meals_off_target', isMiss: true });
      await s.event(SAM, 11, 'did not log steps', { kind: 'steps_target_hit', isMiss: true });
      await s.event(ALEX, 12, 'missed my own workout', { kind: 'workout_missed', isMiss: true });
    });
    it('hides the misses of people who do not share them, but always shows yours', async () => {
      const labels = (await s.feed.feed(ALEX, s.gid, s.q())).items.map((i: any) => i.text);
      expect(labels).toEqual(['missed my own workout']);
    });
    it('shows a miss once its owner shares missed targets, and marks it as a miss', async () => {
      s.db.tables.user.find((u: any) => u.id === NORA).shareMisses = true;
      const items: any[] = (await s.feed.feed(ALEX, s.gid, s.q())).items;
      const nora = items.find((i) => i.author.id === NORA);
      expect(nora).toMatchObject({ ev: 'miss', text: 'followed 0 of 3 meals yesterday', canCheer: true });
      expect(items.find((i) => i.author.id === SAM)).toBeUndefined();
    });
    it('does not show a miss to the group through the person filter either', async () => {
      expect((await s.feed.feed(ALEX, s.gid, s.q({ author: SAM }))).items).toEqual([]);
    });
  });

  it('labels what was done and what is just information', async () => {
    await s.event(NORA, 10, 'finished Upper 2');
    await s.event(NORA, 20, 'moved to Reverse diet', { kind: 'phase_changed' });
    const items: any[] = (await s.feed.feed(ALEX, s.gid, s.q())).items;
    expect(items.map((i) => i.ev)).toEqual(['done', 'info']);
  });

  describe('cheers', () => {
    it('counts cheers, knows mine, and you cannot cheer your own activity', async () => {
      await s.event(NORA, 10, 'finished Upper 2');
      await s.event(ALEX, 20, 'finished Lower 2');
      await s.db.activityCheer.createMany({ data: [{ itemId: 'e1', userId: ALEX }, { itemId: 'e1', userId: SAM }] });
      const items: any[] = (await s.feed.feed(ALEX, s.gid, s.q())).items;
      expect(items.find((i) => i.id === 'e1')).toMatchObject({ cheers: 2, cheeredByMe: true, canCheer: true });
      expect(items.find((i) => i.id === 'e2')).toMatchObject({ cheers: 0, cheeredByMe: false, canCheer: false });
    });
  });

  describe('posts details', () => {
    it('counts likes and comments, and knows what I liked', async () => {
      const p = await s.post(NORA, 'x', 10);
      await s.posts.like(ALEX, p.id);
      await s.posts.like(SAM, p.id);
      await s.posts.comment(SAM, p.id, 'nice');
      const [mine]: any[] = (await s.feed.feed(ALEX, s.gid, s.q())).items;
      expect(mine).toMatchObject({ likes: 2, likedByMe: true, commentCount: 1, kind: 'post', text: 'x' });
      expect(Object.keys(mine.author).sort()).toEqual(['avatarUrl', 'displayName', 'id']); // never an email
      expect(((await s.feed.feed(NORA, s.gid, s.q())).items[0] as any).likedByMe).toBe(false);
    });
  });

  describe('paging', () => {
    it('pages through posts and activity with one cursor, no repeat and no gap', async () => {
      await s.post(NORA, 'p1', 10);
      await s.event(SAM, 20, 'e at 20');
      await s.post(SAM, 'p2', 30);
      await s.event(NORA, 40, 'e at 40');
      await s.post(NORA, 'p3', 50);
      const seen: string[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < 5; i++) {
        const r = await s.feed.feed(ALEX, s.gid, s.q({ limit: 2, cursor }));
        seen.push(...r.items.map((x: any) => x.text ?? x.id));
        if (!r.nextCursor) break;
        cursor = r.nextCursor;
      }
      expect(seen).toEqual(['p1', 'e at 20', 'p2', 'e at 40', 'p3']);
    });
    it('keeps items that share the same timestamp (ordered by id)', async () => {
      await s.event(NORA, 10, 'a');
      await s.event(NORA, 10, 'b');
      await s.event(NORA, 10, 'c');
      const first = await s.feed.feed(ALEX, s.gid, s.q({ limit: 2 }));
      const second = await s.feed.feed(ALEX, s.gid, s.q({ limit: 2, cursor: first.nextCursor! }));
      const all = [...first.items, ...second.items].map((i: any) => i.text).sort();
      expect(all).toEqual(['a', 'b', 'c']);
      expect(second.nextCursor).toBeNull();
    });
    it('refuses a broken cursor', async () => {
      for (const cursor of ['nope', '|x', 'not-a-date|x', '2026-12-09T10:00:00.000Z|']) {
        await expect(s.feed.feed(ALEX, s.gid, s.q({ cursor }))).rejects.toBeInstanceOf(BadRequestException);
      }
    });
  });
});
