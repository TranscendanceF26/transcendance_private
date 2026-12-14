import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RankingNotifier, ordinal } from '../src/social/notifications/ranking.notifier';
import { NotificationsService } from '../src/social/notifications/notifications.service';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM] = [id(1), id(2), id(3)];
const at = (y: number, m: number, d: number, h: number, min = 0) => Date.UTC(y, m - 1, d, h, min);
const SUNDAY_EVENING = at(2026, 12, 13, 20, 5); // Sunday 13 December 2026

describe('ordinal', () => {
  it('writes 1st 2nd 3rd 4th, and the teens and 21st+ correctly', () => {
    expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '10th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th']);
  });
});

describe('RankingNotifier', () => {
  let db: ReturnType<typeof createFakeDb>;
  let board: { board: ReturnType<typeof vi.fn> };
  let notifier: RankingNotifier;
  let gid: string;

  beforeEach(async () => {
    db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam')] });
    gid = (await db.group.create({ data: { name: '42 Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }, { userId: SAM }] } } })).id;
    const ranking = [{ id: NORA }, { id: ALEX }, { id: SAM }]; // Nora 1st, Alex 2nd, Sam 3rd
    board = { board: vi.fn(async () => ({ ranking })) };
    const notifications = new NotificationsService(db as never, { enabled: false, publicKey: null, send: vi.fn() } as never);
    notifier = new RankingNotifier(db as never, board as never, notifications);
    notifier.now = () => SUNDAY_EVENING;
  });
  const texts = (uid: string) => db.tables.notification.filter((n: any) => n.userId === uid).map((n: any) => n.text);

  it('tells each member their place, on Sunday from 20:00 UTC', async () => {
    expect(await notifier.tick()).toBe(3);
    expect(texts(NORA)).toEqual(['Weekly ranking: you are 1st in 42 Crew.']);
    expect(texts(ALEX)).toEqual(['Weekly ranking: you are 2nd in 42 Crew.']);
    expect(texts(SAM)).toEqual(['Weekly ranking: you are 3rd in 42 Crew.']);
    expect(db.tables.notification[0]).toMatchObject({ kind: 'rank', actorId: null, refType: 'group', refId: gid });
  });
  it('waits for Sunday evening', async () => {
    for (const t of [at(2026, 12, 13, 19, 59), at(2026, 12, 12, 21), at(2026, 12, 14, 20, 30), at(2026, 12, 9, 20)]) {
      notifier.now = () => t;
      expect(await notifier.tick()).toBe(0);
    }
    expect(db.tables.notification).toHaveLength(0);
  });
  it('sends once per week even if it runs again, and again the next week', async () => {
    await notifier.tick();
    notifier.now = () => at(2026, 12, 13, 23, 50);
    expect(await notifier.tick()).toBe(0);
    notifier.now = () => at(2026, 12, 20, 20, 0);
    expect(await notifier.tick()).toBe(3);
    expect(db.tables.notification).toHaveLength(6);
  });
  it('skips people who are not in the ranking, and groups with nobody to compare with', async () => {
    board.board.mockImplementation(async (me: string) => ({ ranking: me === SAM ? [{ id: NORA }, { id: ALEX }] : [{ id: NORA }, { id: ALEX }, { id: SAM }] }));
    await notifier.tick();
    expect(texts(SAM)).toEqual([]); // not in the ranking he sees
    board.board.mockImplementation(async () => ({ ranking: [{ id: ALEX }] }));
    db.tables.notification.length = 0;
    notifier.now = () => at(2026, 12, 20, 21, 0);
    expect(await notifier.tick()).toBe(0);
  });
  it('respects the ranking preference', async () => {
    const n = new NotificationsService(db as never, { enabled: false, publicKey: null, send: vi.fn() } as never);
    await n.setPrefs(ALEX, { rank: false });
    await notifier.tick();
    expect(texts(ALEX)).toEqual([]);
    expect(texts(NORA)).toHaveLength(1);
  });
});
