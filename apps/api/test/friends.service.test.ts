import { BadRequestException, ConflictException, HttpException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { FriendsService, MAX_PENDING_OUT, ONLINE_WINDOW_MS, pair } from '../src/social/friends/friends.service';

interface U { id: string; email: string; displayName: string; avatarUrl: string | null; lastSeenAt: Date | null }
interface F { id: string; userLowId: string; userHighId: string; requesterId: string; status: 'PENDING' | 'ACCEPTED'; createdAt: Date; acceptedAt: Date | null }

// ---- a tiny in-memory Prisma: just the calls the service makes ----
function match(row: Record<string, any>, where: Record<string, any>): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as Record<string, any>[]).some((w) => match(row, w));
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('not' in v) return row[k] !== v.not;
      if ('in' in v) return (v.in as unknown[]).includes(row[k]);
      if ('contains' in v) return String(row[k]).toLowerCase().includes(String(v.contains).toLowerCase());
    }
    return row[k] === v;
  });
}
const pick = (u: U, sel?: Record<string, boolean>) => (sel ? Object.fromEntries(Object.keys(sel).map((k) => [k, (u as any)[k]])) : u);

function fakePrisma(users: U[]) {
  const rows: F[] = [];
  let n = 0;
  return {
    rows,
    user: {
      findUnique: async ({ where, select }: any) => { const u = users.find((x) => match(x, where)); return u ? pick(u, select) : null; },
      findMany: async ({ where, select, take }: any) => users.filter((u) => match(u, where)).slice(0, take).map((u) => pick(u, select)),
    },
    friendship: {
      findMany: async ({ where, include }: any) =>
        rows.filter((r) => match(r, where)).map((r) => (include ? { ...r, low: pick(users.find((u) => u.id === r.userLowId)!, include.low.select), high: pick(users.find((u) => u.id === r.userHighId)!, include.high.select) } : r)),
      count: async ({ where }: any) => rows.filter((r) => match(r, where)).length,
      create: async ({ data }: any) => {
        if (rows.some((r) => r.userLowId === data.userLowId && r.userHighId === data.userHighId)) throw Object.assign(new Error('unique'), { code: 'P2002' });
        rows.push({ id: `f${++n}`, createdAt: new Date(), acceptedAt: null, ...data });
      },
      findUnique: async ({ where }: any) => rows.find((r) => r.userLowId === where.userLowId_userHighId.userLowId && r.userHighId === where.userLowId_userHighId.userHighId) ?? null,
      updateMany: async ({ where, data }: any) => { const hit = rows.filter((r) => match(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; },
      deleteMany: async ({ where }: any) => {
        const hit = rows.filter((r) => match(r, where));
        hit.forEach((r) => rows.splice(rows.indexOf(r), 1));
        return { count: hit.length };
      },
    },
  };
}

// uuid-like ids so the sorted pair is predictable
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const mk = (n: number, name: string, over: Partial<U> = {}): U => ({ id: id(n), email: `${name.toLowerCase()}@example.com`, displayName: name, avatarUrl: null, lastSeenAt: null, ...over });
const [ALEX, NORA, SAM] = [id(1), id(2), id(3)];

describe('FriendsService', () => {
  let users: U[];
  let db: ReturnType<typeof fakePrisma>;
  let svc: FriendsService;
  const T0 = new Date('2026-12-09T10:00:00Z').getTime();

  beforeEach(() => {
    users = [mk(1, 'Alex'), mk(2, 'Nora'), mk(3, 'Sam'), mk(4, 'Inès'), mk(5, 'Noé'), mk(6, '')];
    db = fakePrisma(users);
    svc = new FriendsService(db as never);
    svc.now = () => T0;
  });

  it('pair() stores the two ids sorted, whoever asks', () => {
    expect(pair(NORA, ALEX)).toEqual({ userLowId: ALEX, userHighId: NORA });
    expect(pair(ALEX, NORA)).toEqual({ userLowId: ALEX, userHighId: NORA });
  });

  describe('sendRequest', () => {
    it('creates a pending request visible to both sides', async () => {
      expect(await svc.sendRequest(ALEX, { userId: NORA })).toEqual({ status: 'sent' });
      expect((await svc.list(ALEX)).outgoing.map((o) => o.to.id)).toEqual([NORA]);
      expect((await svc.list(NORA)).incoming.map((i) => i.from.id)).toEqual([ALEX]);
      expect((await svc.list(ALEX)).friends).toEqual([]);
    });
    it('works with an email', async () => {
      await svc.sendRequest(ALEX, { email: 'nora@example.com' });
      expect(db.rows).toHaveLength(1);
    });
    it('answers an unknown email like a known one and creates nothing', async () => {
      expect(await svc.sendRequest(ALEX, { email: 'nobody@example.com' })).toEqual({ status: 'sent' });
      expect(db.rows).toHaveLength(0);
    });
    it('refuses yourself, by id or by email', async () => {
      await expect(svc.sendRequest(ALEX, { userId: ALEX })).rejects.toBeInstanceOf(BadRequestException);
      await expect(svc.sendRequest(ALEX, { email: 'alex@example.com' })).rejects.toBeInstanceOf(BadRequestException);
    });
    it('refuses an unknown user id', async () => {
      await expect(svc.sendRequest(ALEX, { userId: id(99) })).rejects.toBeInstanceOf(NotFoundException);
    });
    it('is idempotent: asking twice keeps one row', async () => {
      await svc.sendRequest(ALEX, { userId: NORA });
      expect(await svc.sendRequest(ALEX, { userId: NORA })).toEqual({ status: 'already_sent' });
      expect(db.rows).toHaveLength(1);
    });
    it('accepts instead when the other person had already asked you', async () => {
      await svc.sendRequest(NORA, { userId: ALEX });
      expect(await svc.sendRequest(ALEX, { userId: NORA })).toEqual({ status: 'accepted' });
      expect(db.rows).toHaveLength(1);
      expect(db.rows[0]!.status).toBe('ACCEPTED');
    });
    it('two people asking each other at the same instant end up as one accepted friendship', async () => {
      const results = await Promise.all([svc.sendRequest(ALEX, { userId: NORA }), svc.sendRequest(NORA, { userId: ALEX })]);
      expect(results.map((r) => r.status).sort()).toEqual(['accepted', 'sent']);
      expect(db.rows).toHaveLength(1);
      expect(db.rows[0]!.status).toBe('ACCEPTED');
    });
    it('refuses when you are already friends', async () => {
      await svc.sendRequest(ALEX, { userId: NORA });
      await svc.accept(NORA, db.rows[0]!.id);
      await expect(svc.sendRequest(ALEX, { userId: NORA })).rejects.toBeInstanceOf(ConflictException);
      await expect(svc.sendRequest(NORA, { userId: ALEX })).rejects.toBeInstanceOf(ConflictException);
    });
    it(`caps pending outgoing requests at ${MAX_PENDING_OUT}`, async () => {
      for (let i = 0; i < MAX_PENDING_OUT; i++) db.rows.push({ id: `p${i}`, userLowId: ALEX, userHighId: `x${i}`, requesterId: ALEX, status: 'PENDING', createdAt: new Date(), acceptedAt: null });
      await expect(svc.sendRequest(ALEX, { userId: NORA })).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('accept / decline / cancel', () => {
    let reqId: string;
    beforeEach(async () => { await svc.sendRequest(ALEX, { userId: NORA }); reqId = db.rows[0]!.id; });

    it('only the receiver can accept; both then see a friend', async () => {
      await expect(svc.accept(ALEX, reqId)).rejects.toBeInstanceOf(NotFoundException); // the sender
      await expect(svc.accept(SAM, reqId)).rejects.toBeInstanceOf(NotFoundException); // a stranger
      await svc.accept(NORA, reqId);
      expect((await svc.list(ALEX)).friends.map((f) => f.id)).toEqual([NORA]);
      expect((await svc.list(NORA)).friends.map((f) => f.id)).toEqual([ALEX]);
    });
    it('cannot be accepted twice', async () => {
      await svc.accept(NORA, reqId);
      await expect(svc.accept(NORA, reqId)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('two accept clicks at once: one wins, one gets not found', async () => {
      const r = await Promise.allSettled([svc.accept(NORA, reqId), svc.accept(NORA, reqId)]);
      expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    });
    it('decline removes the request, only for the receiver, and the sender may ask again', async () => {
      await expect(svc.decline(ALEX, reqId)).rejects.toBeInstanceOf(NotFoundException);
      await svc.decline(NORA, reqId);
      expect(db.rows).toHaveLength(0);
      expect(await svc.sendRequest(ALEX, { userId: NORA })).toEqual({ status: 'sent' });
    });
    it('cancel removes the request, only for the sender', async () => {
      await expect(svc.cancel(NORA, reqId)).rejects.toBeInstanceOf(NotFoundException);
      await svc.cancel(ALEX, reqId);
      expect(db.rows).toHaveLength(0);
    });
    it('neither decline nor cancel can touch an accepted friendship', async () => {
      await svc.accept(NORA, reqId);
      await expect(svc.decline(NORA, reqId)).rejects.toBeInstanceOf(NotFoundException);
      await expect(svc.cancel(ALEX, reqId)).rejects.toBeInstanceOf(NotFoundException);
      expect(db.rows).toHaveLength(1);
    });
  });

  describe('remove', () => {
    beforeEach(async () => { await svc.sendRequest(ALEX, { userId: NORA }); await svc.accept(NORA, db.rows[0]!.id); });
    it('works from either side', async () => {
      await svc.remove(NORA, ALEX);
      expect(db.rows).toHaveLength(0);
    });
    it('refuses someone who is not a friend, and a mere pending request', async () => {
      await expect(svc.remove(ALEX, SAM)).rejects.toBeInstanceOf(NotFoundException);
      await svc.sendRequest(ALEX, { userId: SAM });
      await expect(svc.remove(ALEX, SAM)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('does not let a third person remove the friendship', async () => {
      await expect(svc.remove(SAM, ALEX)).rejects.toBeInstanceOf(NotFoundException);
      expect(db.rows).toHaveLength(1);
    });
  });

  describe('list', () => {
    it('shows online only within 2 minutes, online friends first, and only for accepted friends', async () => {
      users[1]!.lastSeenAt = new Date(T0 - 30_000); // Nora: online
      users[2]!.lastSeenAt = new Date(T0 - ONLINE_WINDOW_MS - 1); // Sam: just offline
      for (const other of [NORA, SAM]) { await svc.sendRequest(ALEX, { userId: other }); }
      for (const r of [...db.rows]) await svc.accept(r.userLowId === ALEX ? r.userHighId : r.userLowId, r.id);
      await svc.sendRequest(id(4), { userId: ALEX }); // a pending incoming one
      const l = await svc.list(ALEX);
      expect(l.friends.map((f) => [f.displayName, f.online])).toEqual([['Nora', true], ['Sam', false]]);
      expect(l.incoming).toHaveLength(1);
      expect(l.incoming[0]!.from).not.toHaveProperty('online');
    });
    it('exposes only id, name, avatar and online: never an email', async () => {
      await svc.sendRequest(ALEX, { userId: NORA });
      await svc.accept(NORA, db.rows[0]!.id);
      const l = await svc.list(ALEX);
      expect(Object.keys(l.friends[0]!).sort()).toEqual(['avatarUrl', 'displayName', 'id', 'online']);
    });
    it('is empty for someone with no friends', async () => {
      expect(await svc.list(SAM)).toEqual({ friends: [], incoming: [], outgoing: [] });
    });
  });

  describe('search', () => {
    it('finds by name, case-insensitively, without yourself', async () => {
      expect((await svc.search(ALEX, 'NOR')).map((u) => u.displayName)).toEqual(['Nora']);
      expect(await svc.search(ALEX, 'alex')).toEqual([]);
    });
    it('never returns emails and does not search them', async () => {
      const found = await svc.search(ALEX, 'Nora');
      expect(Object.keys(found[0]!).sort()).toEqual(['avatarUrl', 'displayName', 'id', 'relation']);
      expect((await svc.search(ALEX, 'example')).length).toBe(0);
    });
    it('tells what you already have with each person', async () => {
      await svc.sendRequest(ALEX, { userId: NORA }); // sent to Nora
      await svc.sendRequest(id(5), { userId: ALEX }); // Noé asked Alex
      const byName = Object.fromEntries((await svc.search(ALEX, 'No')).map((u) => [u.displayName, u.relation]));
      expect(byName).toEqual({ Nora: 'request_sent', Noé: 'request_received' });
      await svc.accept(ALEX, db.rows.find((r) => r.requesterId === id(5))!.id);
      expect((await svc.search(ALEX, 'Noé'))[0]!.relation).toBe('friend');
      expect((await svc.search(ALEX, 'Sam'))[0]!.relation).toBe('none');
    });
    it('is limited to 30 searches a minute', async () => {
      for (let i = 0; i < 30; i++) await svc.search(ALEX, 'Nora');
      const err = await svc.search(ALEX, 'Nora').catch((e) => e);
      expect(err).toBeInstanceOf(HttpException);
      expect(err.getStatus()).toBe(429);
    });
  });
});
