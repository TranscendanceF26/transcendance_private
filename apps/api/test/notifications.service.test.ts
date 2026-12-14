import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsService } from '../src/social/notifications/notifications.service';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM, OUT] = [id(1), id(2), id(3), id(4)];

function setup(pushEnabled = false) {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Out')] });
  const push = { enabled: pushEnabled, publicKey: 'pub', send: vi.fn(async () => 'ok' as 'ok' | 'gone' | 'error') };
  return { db, push, svc: new NotificationsService(db as never, push as never) };
}
const social = { kind: 'social' as const, actorId: NORA, text: 'liked your post' };
const rows = (db: ReturnType<typeof setup>['db'], userId: string) => db.tables.notification.filter((n: any) => n.userId === userId);

describe('NotificationsService.notify', () => {
  it('creates one per recipient, never for the person who did it, never twice for the same person', async () => {
    const { svc, db } = setup();
    expect(await svc.notify([ALEX, NORA, SAM, SAM], social)).toBe(2);
    expect(rows(db, NORA)).toHaveLength(0);
    expect(rows(db, ALEX)[0]).toMatchObject({ kind: 'social', actorId: NORA, text: 'liked your post', readAt: null });
  });
  it('does nothing without recipients', async () => {
    const { svc, db } = setup();
    expect(await svc.notify([], social)).toBe(0);
    expect(await svc.notify([NORA], social)).toBe(0); // only the actor
    expect(db.tables.notification).toHaveLength(0);
  });
  it('is all on by default and keeps the reference for the tap', async () => {
    const { svc, db } = setup();
    await svc.notify([ALEX], { ...social, ref: { type: 'post', id: 'p1', groupId: 'g1' } });
    expect(rows(db, ALEX)[0]).toMatchObject({ refType: 'post', refId: 'p1', groupId: 'g1' });
  });
  it('skips people who turned that type off, but not the other types', async () => {
    const { svc, db } = setup();
    await svc.setPrefs(ALEX, { miss: false });
    await svc.notify([ALEX, SAM], { kind: 'miss', actorId: NORA, text: 'did not follow the plan' });
    expect(rows(db, ALEX)).toHaveLength(0);
    expect(rows(db, SAM)).toHaveLength(1);
    await svc.notify([ALEX], social);
    expect(rows(db, ALEX)).toHaveLength(1);
  });
  it('the same dedupe key is one notification per person, a new key is a new one', async () => {
    const { svc, db } = setup();
    const n = { kind: 'rank' as const, actorId: null, text: 'Weekly ranking: you are 2nd in Crew.', dedupeKey: 'rank:2026-12-07:g1' };
    expect(await svc.notify([ALEX], n)).toBe(1);
    expect(await svc.notify([ALEX], n)).toBe(0);
    expect(await svc.notify([ALEX], { ...n, dedupeKey: 'rank:2026-12-14:g1' })).toBe(1);
    expect(rows(db, ALEX)).toHaveLength(2);
  });
});

describe('push', () => {
  const sub = (userId: string, endpoint: string) => ({ id: endpoint, userId, endpoint, p256dh: 'k', auth: 'a' });
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup(true);
    s.db.tables.pushSubscription.push(sub(ALEX, 'https://fcm.googleapis.com/a'), sub(SAM, 'https://fcm.googleapis.com/s'));
  });

  it('sends the sentence with the name to subscribed recipients only', async () => {
    await s.svc.notify([ALEX, NORA, SAM], { kind: 'done', actorId: NORA, text: 'finished Upper 2' });
    expect(s.push.send).toHaveBeenCalledTimes(2);
    expect(s.push.send).toHaveBeenCalledWith(expect.objectContaining({ endpoint: 'https://fcm.googleapis.com/a' }), { title: 'Stepzero', body: 'Nora finished Upper 2', tag: 'done', url: '/friends' });
  });
  it('sends no push for a type the person turned off', async () => {
    await s.svc.setPrefs(ALEX, { done: false });
    await s.svc.notify([ALEX], { kind: 'done', actorId: NORA, text: 'finished Upper 2' });
    expect(s.push.send).not.toHaveBeenCalled();
  });
  it('sends no push when push is not configured', async () => {
    const off = setup(false);
    off.db.tables.pushSubscription.push(sub(ALEX, 'https://fcm.googleapis.com/a'));
    await off.svc.notify([ALEX], social);
    expect(off.push.send).not.toHaveBeenCalled();
    expect(rows(off.db, ALEX)).toHaveLength(1); // the bell still works
  });
  it('does not push a duplicate', async () => {
    const n = { kind: 'rank' as const, actorId: null, text: 'Weekly ranking: you are 1st in Crew.', dedupeKey: 'k' };
    await s.svc.notify([ALEX], n);
    s.push.send.mockClear();
    await s.svc.notify([ALEX], n);
    expect(s.push.send).not.toHaveBeenCalled();
  });
  it('writes the app\'s own notifications without a name', async () => {
    await s.svc.notify([ALEX], { kind: 'rank', actorId: null, text: 'Weekly ranking: you are 4th in Crew.' });
    expect(s.push.send).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ body: 'Weekly ranking: you are 4th in Crew.' }));
  });
  it('cuts a long body to 140 characters', async () => {
    await s.svc.notify([ALEX], { kind: 'social', actorId: NORA, text: 'x'.repeat(300) });
    const payload = (s.push.send.mock.calls[0] as unknown as [unknown, { body: string }])[1];
    expect(payload.body).toHaveLength(140);
  });
  it('forgets a subscription the browser says is gone, keeps one that just failed', async () => {
    s.push.send.mockResolvedValueOnce('gone').mockResolvedValueOnce('error');
    await s.svc.notify([ALEX, SAM], social);
    expect(s.db.tables.pushSubscription.map((x: any) => x.endpoint)).toEqual(['https://fcm.googleapis.com/s']);
  });
  it('never fails the notification because the push failed', async () => {
    s.push.send.mockRejectedValue(new Error('network'));
    await expect(s.svc.notify([ALEX], social)).resolves.toBe(1);
    expect(rows(s.db, ALEX)).toHaveLength(1);
  });
});

describe('list and read', () => {
  it('lists mine, newest first, with who did it and where to go, and counts the unread', async () => {
    const { svc } = setup();
    await svc.notify([ALEX], { kind: 'social', actorId: NORA, text: 'first' });
    await svc.notify([ALEX], { kind: 'done', actorId: SAM, text: 'second', ref: { type: 'activity', id: 'e1' } });
    await svc.notify([SAM], { kind: 'social', actorId: NORA, text: 'not for Alex' });
    const r = await svc.list(ALEX, 30);
    expect(r.unread).toBe(2);
    expect(r.items.map((i) => i.text)).toEqual(['second', 'first']);
    expect(r.items[0]).toMatchObject({ read: false, kind: 'done', actor: { id: SAM, displayName: 'Sam' }, ref: { type: 'activity', id: 'e1', groupId: null } });
    expect(Object.keys(r.items[0]!.actor!).sort()).toEqual(['avatarUrl', 'displayName', 'id']); // no email
  });
  it('honours the limit but counts every unread', async () => {
    const { svc } = setup();
    for (let i = 0; i < 5; i++) await svc.notify([ALEX], { kind: 'social', actorId: NORA, text: `n${i}` });
    const r = await svc.list(ALEX, 2);
    expect(r.items).toHaveLength(2);
    expect(r.unread).toBe(5);
  });
  it('marks one as read, only if it is yours, and is idempotent', async () => {
    const { svc, db } = setup();
    await svc.notify([ALEX, SAM], social);
    const mine = rows(db, ALEX)[0].id, theirs = rows(db, SAM)[0].id;
    await svc.markRead(ALEX, theirs); // not yours: nothing happens
    expect(rows(db, SAM)[0].readAt).toBeNull();
    await svc.markRead(ALEX, mine);
    await svc.markRead(ALEX, mine);
    expect((await svc.list(ALEX, 30)).unread).toBe(0);
    expect((await svc.list(ALEX, 30)).items[0]!.read).toBe(true);
  });
  it('marks all of mine as read and no one else\'s', async () => {
    const { svc } = setup();
    await svc.notify([ALEX, SAM], social);
    await svc.notify([ALEX, SAM], social);
    await svc.markAllRead(ALEX);
    expect((await svc.list(ALEX, 30)).unread).toBe(0);
    expect((await svc.list(SAM, 30)).unread).toBe(2);
  });
});

describe('preferences', () => {
  it('are all on until changed', async () => {
    expect(await setup().svc.getPrefs(ALEX)).toEqual({ done: true, miss: true, social: true, rank: true });
  });
  it('change one at a time and are remembered', async () => {
    const { svc } = setup();
    expect(await svc.setPrefs(ALEX, { social: false })).toEqual({ done: true, miss: true, social: false, rank: true });
    expect(await svc.setPrefs(ALEX, { rank: false })).toEqual({ done: true, miss: true, social: false, rank: false });
    expect(await svc.getPrefs(ALEX)).toEqual({ done: true, miss: true, social: false, rank: false });
  });
  it('do not touch other people\'s', async () => {
    const { svc } = setup();
    await svc.setPrefs(ALEX, { done: false });
    expect((await svc.getPrefs(NORA)).done).toBe(true);
  });
  it('two first changes at once end as one row with both values', async () => {
    const { svc, db } = setup();
    await Promise.all([svc.setPrefs(ALEX, { done: false }), svc.setPrefs(ALEX, { miss: false })]);
    expect(db.tables.notificationPref).toHaveLength(1);
    expect(await svc.getPrefs(ALEX)).toMatchObject({ done: false, miss: false });
  });
});

describe('push subscriptions', () => {
  const s1 = { endpoint: 'https://fcm.googleapis.com/abc', keys: { p256dh: 'k1', auth: 'a1' } };
  it('stores a subscription', async () => {
    const { svc, db } = setup();
    await svc.subscribe(ALEX, s1);
    expect(db.tables.pushSubscription).toHaveLength(1);
    expect(db.tables.pushSubscription[0]).toMatchObject({ userId: ALEX, endpoint: s1.endpoint, p256dh: 'k1', auth: 'a1' });
  });
  it('the same browser subscribing again keeps one row, with the new keys and the signed-in user', async () => {
    const { svc, db } = setup();
    await svc.subscribe(ALEX, s1);
    await svc.subscribe(NORA, { ...s1, keys: { p256dh: 'k2', auth: 'a2' } });
    expect(db.tables.pushSubscription).toHaveLength(1);
    expect(db.tables.pushSubscription[0]).toMatchObject({ userId: NORA, p256dh: 'k2' });
  });
  it('unsubscribe removes only your own', async () => {
    const { svc, db } = setup();
    await svc.subscribe(ALEX, s1);
    await svc.unsubscribe(OUT, s1.endpoint);
    expect(db.tables.pushSubscription).toHaveLength(1);
    await svc.unsubscribe(ALEX, s1.endpoint);
    expect(db.tables.pushSubscription).toHaveLength(0);
  });
});
