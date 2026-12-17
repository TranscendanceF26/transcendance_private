// The services emit small events; the listener (tested apart) turns them into notifications.
// NOTE: adjust these three import paths to your folders (groups/, activities/).
import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { ActivityListener } from '../src/social/activities/activity.listener';
import { ActivityService } from '../src/social/activities/activity.service';
import { GroupsService } from '../src/social/groups/groups.service';
import { PostsService } from '../src/social/groups/posts.service';
import { CREW_EVENTS } from '../src/social/notifications/notification.events';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA] = [id(1), id(2)];

async function setup() {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora')] });
  const g = await db.group.create({ data: { name: 'Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }] } } });
  const events = { emit: vi.fn() };
  const photos = { save: vi.fn(async () => undefined), read: vi.fn(), remove: vi.fn() };
  const groups = new GroupsService(db as never, photos as never);
  return { db, g, events, photos, posts: new PostsService(db as never, groups, photos as never, events as never) };
}

describe('PostsService events', () => {
  it('emits a post event with the group, the author and whether it has a photo', async () => {
    const s = await setup();
    const { id: postId } = await s.posts.create(NORA, s.g.id, { text: 'hi' });
    expect(s.events.emit).toHaveBeenCalledWith(CREW_EVENTS.POST_CREATED, { postId, groupId: s.g.id, authorId: NORA, hasPhoto: false });
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#c33' } }).png().toBuffer();
    const withPhoto = await s.posts.create(NORA, s.g.id, { text: 'p' }, png);
    expect(s.events.emit).toHaveBeenLastCalledWith(CREW_EVENTS.POST_CREATED, expect.objectContaining({ postId: withPhoto.id, hasPhoto: true }));
  });
  it('emits nothing for a post that was refused', async () => {
    const s = await setup();
    await expect(s.posts.create(NORA, s.g.id, {})).rejects.toThrow();
    expect(s.events.emit).not.toHaveBeenCalled();
  });
  it('emits a like event only for the first like, not for repeated or simultaneous clicks', async () => {
    const s = await setup();
    const { id: postId } = await s.posts.create(NORA, s.g.id, { text: 'hi' });
    s.events.emit.mockClear();
    await Promise.all([s.posts.like(ALEX, postId), s.posts.like(ALEX, postId)]);
    await s.posts.like(ALEX, postId);
    expect(s.events.emit.mock.calls.filter((c) => c[0] === CREW_EVENTS.LIKE_CREATED)).toHaveLength(1);
    expect(s.events.emit).toHaveBeenCalledWith(CREW_EVENTS.LIKE_CREATED, { postId, userId: ALEX });
  });
  it('emits a comment event', async () => {
    const s = await setup();
    const { id: postId } = await s.posts.create(NORA, s.g.id, { text: 'hi' });
    const { id: commentId } = await s.posts.comment(ALEX, postId, 'nice');
    expect(s.events.emit).toHaveBeenCalledWith(CREW_EVENTS.COMMENT_CREATED, { postId, commentId, authorId: ALEX });
  });
  it('emits "feed changed" when a post, a like or a comment is removed, and only if something was removed', async () => {
    const s = await setup();
    const { id: postId } = await s.posts.create(NORA, s.g.id, { text: 'hi' });
    await s.posts.like(ALEX, postId);
    const { id: commentId } = await s.posts.comment(ALEX, postId, 'nice');
    s.events.emit.mockClear();
    await s.posts.unlike(ALEX, postId);
    await s.posts.unlike(ALEX, postId); // nothing left to remove
    await s.posts.deleteComment(ALEX, commentId);
    await s.posts.delete(NORA, postId);
    const changed = s.events.emit.mock.calls.filter((c) => c[0] === CREW_EVENTS.FEED_CHANGED).map((c) => c[1]);
    expect(changed).toEqual([{ groupId: s.g.id }, { groupId: s.g.id, postId }, { groupId: s.g.id, postId }]);
  });
  it('works without an event emitter', async () => {
    const s = await setup();
    const plain = new PostsService(s.db as never, new GroupsService(s.db as never, s.photos as never), s.photos as never);
    await expect(plain.create(NORA, s.g.id, { text: 'hi' })).resolves.toHaveProperty('id');
  });
});

describe('ActivityListener and ActivityService events', () => {
  const ev = { id: 'ev-1', userId: NORA, at: '2026-12-09T10:00:00.000Z', kind: 'workout_done', label: 'finished Lower 2', isMiss: false };

  it('announces a stored activity once, not when the same event arrives again', async () => {
    const s = await setup();
    const listener = new ActivityListener(s.db as never, s.events as never);
    await listener.handle(ev);
    await listener.handle(ev);
    expect(s.events.emit.mock.calls.filter((c) => c[0] === CREW_EVENTS.ACTIVITY_STORED)).toHaveLength(1);
    expect(s.events.emit).toHaveBeenCalledWith(CREW_EVENTS.ACTIVITY_STORED, { itemId: 'ev-1', userId: NORA, kind: 'workout_done', label: 'finished Lower 2', isMiss: false });
  });
  it('announces nothing for an invalid activity', async () => {
    const s = await setup();
    await new ActivityListener(s.db as never, s.events as never).handle({ ...ev, label: 'reached 78 kg' });
    expect(s.events.emit).not.toHaveBeenCalled();
  });
  it('announces a cheer once, with the owner of the activity and whether it was a miss', async () => {
    const s = await setup();
    await new ActivityListener(s.db as never).handle(ev);
    const svc = new ActivityService(s.db as never, s.events as never);
    await Promise.all([svc.cheer(ALEX, 'ev-1'), svc.cheer(ALEX, 'ev-1')]);
    expect(s.events.emit.mock.calls.filter((c) => c[0] === CREW_EVENTS.CHEER_CREATED)).toHaveLength(1);
    expect(s.events.emit).toHaveBeenCalledWith(CREW_EVENTS.CHEER_CREATED, { itemId: 'ev-1', userId: ALEX, ownerId: NORA, isMiss: false });
  });
});
