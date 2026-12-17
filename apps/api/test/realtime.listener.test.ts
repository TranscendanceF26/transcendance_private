import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RealtimeListener } from '../src/social/realtime/realtime.listener';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM, OUT, MIA] = [id(1), id(2), id(3), id(4), id(5)];

async function setup() {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Out'), mkUser(5, 'Mia')] });
  const crew = await db.group.create({ data: { name: 'Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }, { userId: SAM }] } } });
  const gym = await db.group.create({ data: { name: 'Gym', members: { create: [{ userId: NORA, role: 'OWNER' }, { userId: MIA }] } } });
  await db.group.create({ data: { name: 'Elsewhere', members: { create: [{ userId: OUT, role: 'OWNER' }] } } });
  const post = await db.post.create({ data: { groupId: crew.id, authorId: NORA, body: 'x' } });
  const hub = { sendToUsers: vi.fn() };
  return { db, hub, crewId: crew.id as string, gymId: gym.id as string, postId: post.id as string, listener: new RealtimeListener(db as never, hub as never) };
}
const calls = (hub: { sendToUsers: ReturnType<typeof vi.fn> }) => hub.sendToUsers.mock.calls.map(([ids, msg]) => [[...ids].sort(), msg]);

describe('RealtimeListener', () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => { s = await setup(); });

  it('a new post: every member of the group is told the feed changed', async () => {
    await s.listener.onPost({ postId: s.postId, groupId: s.crewId, authorId: NORA, hasPhoto: false });
    expect(calls(s.hub)).toEqual([[[ALEX, NORA, SAM].sort(), { t: 'feed', g: s.crewId }]]);
  });
  it('a comment: the members of the post\'s group, with the post id', async () => {
    await s.listener.onComment({ postId: s.postId, commentId: 'c1', authorId: SAM });
    expect(calls(s.hub)).toEqual([[[ALEX, NORA, SAM].sort(), { t: 'comments', g: s.crewId, p: s.postId }]]);
  });
  it('a like: the members of the post\'s group', async () => {
    await s.listener.onLike({ postId: s.postId, userId: ALEX });
    expect(calls(s.hub)).toEqual([[[ALEX, NORA, SAM].sort(), { t: 'feed', g: s.crewId }]]);
  });
  it('a new activity: one hint per group of the person, each to that group\'s members only', async () => {
    await s.listener.onActivity({ itemId: 'e1', userId: NORA, kind: 'workout_done', label: 'finished Upper 2', isMiss: false });
    expect(calls(s.hub)).toEqual(expect.arrayContaining([
      [[ALEX, NORA, SAM].sort(), { t: 'feed', g: s.crewId }],
      [[MIA, NORA].sort(), { t: 'feed', g: s.gymId }],
    ]));
    expect(calls(s.hub)).toHaveLength(2);
    expect(JSON.stringify(calls(s.hub))).not.toContain(OUT);
  });
  it('a miss of someone who does not share misses: only they are told, in each of their groups (nobody else can see it)', async () => {
    await s.listener.onActivity({ itemId: 'e2', userId: NORA, kind: 'workout_missed', label: 'missed Upper 2', isMiss: true });
    expect(calls(s.hub)).toEqual(expect.arrayContaining([
      [[NORA], { t: 'feed', g: s.crewId }],
      [[NORA], { t: 'feed', g: s.gymId }],
    ]));
    expect(calls(s.hub)).toHaveLength(2);
  });
  it('a miss of someone who shares misses: every member of their groups, like anything they did', async () => {
    s.db.tables.user.find((u: { id: string }) => u.id === NORA).shareMisses = true;
    await s.listener.onActivity({ itemId: 'e2', userId: NORA, kind: 'workout_missed', label: 'missed Upper 2', isMiss: true });
    expect(calls(s.hub)).toEqual(expect.arrayContaining([
      [[ALEX, NORA, SAM].sort(), { t: 'feed', g: s.crewId }],
      [[MIA, NORA].sort(), { t: 'feed', g: s.gymId }],
    ]));
    expect(calls(s.hub)).toHaveLength(2);
  });
  it('a cheer: the groups of the person who received it', async () => {
    await s.listener.onCheer({ itemId: 'e1', userId: ALEX, ownerId: MIA, isMiss: false });
    expect(calls(s.hub)).toEqual([[[MIA, NORA].sort(), { t: 'feed', g: s.gymId }]]);
  });
  it('something removed: the feed refreshes for the group, and the comments of that post when known', async () => {
    await s.listener.onFeedChanged({ groupId: s.crewId });
    expect(calls(s.hub)).toEqual([[[ALEX, NORA, SAM].sort(), { t: 'feed', g: s.crewId }]]);
    s.hub.sendToUsers.mockClear();
    await s.listener.onFeedChanged({ groupId: s.crewId, postId: s.postId });
    expect(calls(s.hub)).toEqual([
      [[ALEX, NORA, SAM].sort(), { t: 'feed', g: s.crewId }],
      [[ALEX, NORA, SAM].sort(), { t: 'comments', g: s.crewId, p: s.postId }],
    ]);
  });
  it('new notifications: exactly the people who got them', async () => {
    await s.listener.onNotifications({ userIds: [ALEX, SAM] });
    expect(calls(s.hub)).toEqual([[[ALEX, SAM].sort(), { t: 'notifications' }]]);
  });
  it('says nothing for a post or group that no longer exists', async () => {
    await s.listener.onComment({ postId: id(999), commentId: 'c', authorId: SAM });
    await s.listener.onLike({ postId: id(999), userId: SAM });
    await s.listener.onActivity({ itemId: 'e', userId: OUT, kind: 'workout_done', label: 'x', isMiss: false }); // Out only has his own group
    expect(calls(s.hub).every(([ids]) => (ids as string[]).every((u) => u === OUT))).toBe(true);
  });
  it('never throws, whatever goes wrong', async () => {
    s.hub.sendToUsers.mockImplementation(() => { throw new Error('socket exploded'); });
    await expect(s.listener.onPost({ postId: s.postId, groupId: s.crewId, authorId: NORA, hasPhoto: false })).resolves.toBeUndefined();
    await expect(s.listener.onNotifications({ userIds: [ALEX] })).resolves.toBeUndefined();
  });
});
