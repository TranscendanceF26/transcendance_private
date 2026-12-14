import { describe, expect, it, vi } from 'vitest';
import { NotificationsListener } from '../src/social/notifications/notifications.listener';
import { NotificationsService } from '../src/social/notifications/notifications.service';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM, OUT, MIA] = [id(1), id(2), id(3), id(4), id(5)];

async function setup() {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Out'), mkUser(5, 'Mia')] });
  const crew = await db.group.create({ data: { name: 'Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }, { userId: SAM }] } } });
  // Mia and Nora share a second group; Out is alone in his
  await db.group.create({ data: { name: 'Gym', members: { create: [{ userId: NORA, role: 'OWNER' }, { userId: MIA }] } } });
  await db.group.create({ data: { name: 'Elsewhere', members: { create: [{ userId: OUT, role: 'OWNER' }] } } });
  const push = { enabled: false, publicKey: null, send: vi.fn() };
  const notifications = new NotificationsService(db as never, push as never);
  const post = await db.post.create({ data: { groupId: crew.id, authorId: NORA, body: 'x' } });
  return { db, notifications, listener: new NotificationsListener(db as never, notifications), gid: crew.id as string, postId: post.id as string };
}
const to = (s: Awaited<ReturnType<typeof setup>>, userId: string) => s.db.tables.notification.filter((n: any) => n.userId === userId);

describe('a new post', () => {
  it('notifies the other members of that group, with the group name', async () => {
    const s = await setup();
    await s.listener.onPost({ postId: s.postId, groupId: s.gid, authorId: NORA, hasPhoto: false });
    expect(to(s, ALEX)[0]).toMatchObject({ kind: 'social', actorId: NORA, text: 'posted in Crew', refType: 'post', refId: s.postId, groupId: s.gid });
    expect(to(s, SAM)).toHaveLength(1);
    expect(to(s, NORA)).toHaveLength(0); // the author
    expect(to(s, OUT)).toHaveLength(0); // another group
    expect(to(s, MIA)).toHaveLength(0);
  });
  it('says "a photo" when there is one', async () => {
    const s = await setup();
    await s.listener.onPost({ postId: s.postId, groupId: s.gid, authorId: NORA, hasPhoto: true });
    expect(to(s, ALEX)[0].text).toBe('posted a photo in Crew');
  });
  it('does nothing for a group that no longer exists', async () => {
    const s = await setup();
    await s.listener.onPost({ postId: s.postId, groupId: id(999), authorId: NORA, hasPhoto: false });
    expect(s.db.tables.notification).toHaveLength(0);
  });
});

describe('comments and likes', () => {
  it('tell the author of the post', async () => {
    const s = await setup();
    await s.listener.onComment({ postId: s.postId, commentId: 'c1', authorId: SAM });
    await s.listener.onLike({ postId: s.postId, userId: ALEX });
    expect(to(s, NORA).map((n: any) => [n.actorId, n.text])).toEqual([[SAM, 'commented on your post'], [ALEX, 'liked your post']]);
    expect(to(s, NORA)[0]).toMatchObject({ refType: 'post', refId: s.postId, groupId: s.gid });
  });
  it('say nothing when you comment on or like your own post', async () => {
    const s = await setup();
    await s.listener.onComment({ postId: s.postId, commentId: 'c1', authorId: NORA });
    await s.listener.onLike({ postId: s.postId, userId: NORA });
    expect(s.db.tables.notification).toHaveLength(0);
  });
  it('respect the social preference', async () => {
    const s = await setup();
    await s.notifications.setPrefs(NORA, { social: false });
    await s.listener.onLike({ postId: s.postId, userId: SAM });
    expect(to(s, NORA)).toHaveLength(0);
  });
});

describe('cheers and nudges', () => {
  it('tell the owner of the activity', async () => {
    const s = await setup();
    await s.listener.onCheer({ itemId: 'e1', userId: SAM, ownerId: NORA, isMiss: false });
    await s.listener.onCheer({ itemId: 'e2', userId: SAM, ownerId: NORA, isMiss: true });
    expect(to(s, NORA).map((n: any) => n.text)).toEqual(['cheered you on', 'sent you a nudge']);
    expect(to(s, NORA)[0]).toMatchObject({ kind: 'social', refType: 'activity', refId: 'e1' });
  });
});

describe('automatic activity', () => {
  const done = { itemId: 'e1', userId: NORA, kind: 'workout_done', label: 'finished Upper 2', isMiss: false };

  it('tells the people who share a group with the person, once each, and nobody else', async () => {
    const s = await setup();
    await s.listener.onActivity(done);
    expect(to(s, ALEX)[0]).toMatchObject({ kind: 'done', actorId: NORA, text: 'finished Upper 2', refType: 'activity', refId: 'e1' });
    expect(to(s, SAM)).toHaveLength(1);
    expect(to(s, MIA)).toHaveLength(1); // through the second group
    expect(to(s, NORA)).toHaveLength(0);
    expect(to(s, OUT)).toHaveLength(0);
  });
  it('a person in two of the groups is told once', async () => {
    const s = await setup();
    await s.db.groupMember.createMany({ data: [{ groupId: (await s.db.group.create({ data: { name: 'Third', members: { create: [{ userId: NORA, role: 'OWNER' }, { userId: ALEX }] } } })).id, userId: SAM }] });
    await s.listener.onActivity(done);
    expect(to(s, ALEX)).toHaveLength(1);
  });
  it('notifies the other kinds of done events too, but not phase changes', async () => {
    const s = await setup();
    await s.listener.onActivity({ ...done, itemId: 'a', kind: 'steps_target_hit', label: 'hit the step target 5 days in a row' });
    await s.listener.onActivity({ ...done, itemId: 'b', kind: 'meals_on_target', label: 'followed 3 of 3 meals yesterday' });
    await s.listener.onActivity({ ...done, itemId: 'c', kind: 'phase_changed', label: 'moved to Reverse diet' });
    await s.listener.onActivity({ ...done, itemId: 'd', kind: 'week_plan_ready', label: 'the week plan is ready' });
    expect(to(s, ALEX).map((n: any) => n.refId)).toEqual(['a', 'b']);
  });
  it('sends a miss only when its owner shares missed targets, as a nudge invitation', async () => {
    const s = await setup();
    const miss = { itemId: 'm1', userId: NORA, kind: 'meals_off_target', label: 'followed 0 of 3 meals yesterday', isMiss: true };
    await s.listener.onActivity(miss);
    expect(s.db.tables.notification).toHaveLength(0);
    s.db.tables.user.find((u: any) => u.id === NORA).shareMisses = true;
    await s.listener.onActivity(miss);
    expect(to(s, ALEX)[0]).toMatchObject({ kind: 'miss', text: 'followed 0 of 3 meals yesterday. Send a nudge?', refId: 'm1' });
  });
  it('respects the done and miss preferences of each person', async () => {
    const s = await setup();
    await s.notifications.setPrefs(ALEX, { done: false });
    await s.listener.onActivity(done);
    expect(to(s, ALEX)).toHaveLength(0);
    expect(to(s, SAM)).toHaveLength(1);
  });
});

describe('robustness', () => {
  it('a failure inside a handler never reaches the caller', async () => {
    const s = await setup();
    s.notifications.notify = vi.fn().mockRejectedValue(new Error('database is down'));
    await expect(s.listener.onPost({ postId: s.postId, groupId: s.gid, authorId: NORA, hasPhoto: false })).resolves.toBeUndefined();
    await expect(s.listener.onLike({ postId: s.postId, userId: SAM })).resolves.toBeUndefined();
    await expect(s.listener.onActivity({ itemId: 'e1', userId: NORA, kind: 'workout_done', label: 'x', isMiss: false })).resolves.toBeUndefined();
  });
});
