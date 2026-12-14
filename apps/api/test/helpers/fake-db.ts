// A tiny in-memory stand-in for PrismaService: only what groups.service and posts.service call.
// Not a Prisma clone: just enough where/orderBy/cursor/cascade behaviour to test the rules.
import { randomUUID } from 'node:crypto';

type Row = Record<string, any>;
export const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const eq = (a: unknown, b: unknown) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);

export function match(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as Row[]).some((w) => match(row, w));
    if (k === 'AND') return (v as Row[]).every((w) => match(row, w));
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('not' in v) return row[k] !== v.not;
      if ('in' in v) return (v.in as unknown[]).includes(row[k]);
      if ('contains' in v) return String(row[k]).toLowerCase().includes(String(v.contains).toLowerCase());
      if ('lt' in v) return row[k] < v.lt; // works for strings and Dates
    }
    return eq(row[k], v);
  });
}

const flatten = (where: Row): Row => {
  const out: Row = {};
  for (const [k, v] of Object.entries(where)) {
    if (k.includes('_') && v && typeof v === 'object' && !('in' in v) && !('not' in v)) Object.assign(out, v); // groupId_userId: { groupId, userId }
    else out[k] = v;
  }
  return out;
};

const keyOf = (name: string, r: Row) =>
  name === 'groupMember' ? `${r.groupId}|${r.userId}` : name === 'postLike' ? `${r.postId}|${r.userId}` : name === 'activityCheer' ? `${r.itemId}|${r.userId}` : name === 'notificationPref' ? r.userId : name === 'pushSubscription' ? r.endpoint : name === 'notification' && r.dedupeKey ? `${r.userId}|${r.dedupeKey}` : name === 'friendship' ? `${r.userLowId}|${r.userHighId}` : r.id;

export function createFakeDb(seed: { users: Row[]; friendships?: Row[] }) {
  let clock = Date.UTC(2026, 11, 9, 10, 0, 0);
  const tick = () => new Date((clock += 1000));
  const tables: Record<string, Row[]> = {
    user: seed.users.map((u) => ({ avatarUrl: null, shareMisses: false, ...u })),
    friendship: seed.friendships ?? [],
    group: [], groupMember: [], post: [], postLike: [], postComment: [], activityItem: [], activityCheer: [], notification: [], notificationPref: [], pushSubscription: [],
  };

  const order = (rows: Row[], orderBy?: Row | Row[]) => {
    const specs = ([] as Row[]).concat(orderBy ?? []).flatMap((o) => Object.entries(o));
    return [...rows].sort((a, b) => {
      for (const [f, dir] of specs) {
        const av = a[f] instanceof Date ? a[f].getTime() : a[f];
        const bv = b[f] instanceof Date ? b[f].getTime() : b[f];
        if (av !== bv) return (av < bv ? -1 : 1) * (dir === 'desc' ? -1 : 1);
      }
      return 0;
    });
  };
  const pick = (r: Row, select?: Row) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, r[k]])) : r);

  const model = (name: string) => {
    const rows = () => tables[name]!;
    const dup = (r: Row) => rows().some((x) => keyOf(name, x) === keyOf(name, r));
    const insert = (data: Row) => {
      const r: Row = { ...data };
      if (['group', 'post', 'postComment', 'friendship', 'notification', 'pushSubscription'].includes(name)) r.id ??= randomUUID();
      if (name === 'notification') { r.readAt ??= null; r.actorId ??= null; r.refType ??= null; r.refId ??= null; r.groupId ??= null; r.dedupeKey ??= null; }
      r.createdAt ??= tick();
      if (name === 'groupMember') { r.joinedAt ??= tick(); r.role ??= 'MEMBER'; }
      if (name === 'post') { r.hasPhoto ??= false; r.body ??= null; r.recipeId ??= null; r.recipeName ??= null; r.workout ??= null; }
      if (dup(r)) throw Object.assign(new Error('unique'), { code: 'P2002' });
      rows().push(r);
      return r;
    };
    const api = {
      findMany: async ({ where, orderBy, take, cursor, skip, select }: Row = {}) => {
        let list = order(rows().filter((r) => match(r, flatten(where ?? {}))), orderBy);
        if (cursor) { const i = list.findIndex((r) => r.id === cursor.id); list = i < 0 ? [] : list.slice(i + (skip ?? 0)); }
        if (take !== undefined) list = list.slice(0, take);
        return list.map((r) => pick(r, select));
      },
      findUnique: async ({ where, select }: Row) => { const r = rows().find((x) => match(x, flatten(where))); return r ? pick(r, select) : null; },
      count: async ({ where }: Row = {}) => rows().filter((r) => match(r, flatten(where ?? {}))).length,
      create: async ({ data }: Row) => {
        const { members, ...rest } = data;
        const r = insert(rest);
        if (name === 'group' && members?.create) for (const m of members.create) tables.groupMember!.push({ groupId: r.id, userId: m.userId, role: m.role ?? 'MEMBER', joinedAt: tick() });
        return r;
      },
      createMany: async ({ data, skipDuplicates }: Row) => {
        let count = 0;
        for (const d of data) { try { insert(d); count++; } catch (e) { if (!skipDuplicates) throw e; } }
        return { count };
      },
      update: async ({ where, data }: Row) => { const r = rows().find((x) => match(x, flatten(where))); if (!r) throw new Error('not found'); Object.assign(r, data); return r; },
      updateMany: async ({ where, data }: Row) => { const hit = rows().filter((r) => match(r, flatten(where))); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; },
      delete: async ({ where }: Row) => { const r = rows().find((x) => match(x, flatten(where))); if (!r) throw new Error('not found'); remove(name, r); return r; },
      deleteMany: async ({ where }: Row) => { const hit = rows().filter((r) => match(r, flatten(where))); hit.forEach((r) => remove(name, r)); return { count: hit.length }; },
      groupBy: async ({ by, where }: Row) => {
        const f = by[0] as string;
        const counts = new Map<unknown, number>();
        for (const r of rows().filter((x) => match(x, flatten(where ?? {})))) counts.set(r[f], (counts.get(r[f]) ?? 0) + 1);
        return [...counts].map(([v, n]) => ({ [f]: v, _count: { _all: n } }));
      },
    };
    return api;
  };

  // deleting a parent removes what hangs from it (onDelete: Cascade)
  function remove(name: string, r: Row) {
    const t = tables[name]!;
    t.splice(t.indexOf(r), 1);
    if (name === 'group') {
      for (const p of tables.post!.filter((x) => x.groupId === r.id)) remove('post', p);
      tables.groupMember = tables.groupMember!.filter((m) => m.groupId !== r.id);
    }
    if (name === 'post') {
      tables.postLike = tables.postLike!.filter((l) => l.postId !== r.id);
      tables.postComment = tables.postComment!.filter((c) => c.postId !== r.id);
    }
  }

  const db: Record<string, any> = {
    tables,
    user: model('user'), friendship: model('friendship'), group: model('group'), groupMember: model('groupMember'),
    post: model('post'), postLike: model('postLike'), postComment: model('postComment'), activityItem: model('activityItem'), activityCheer: model('activityCheer'),
    notification: model('notification'), notificationPref: model('notificationPref'), pushSubscription: model('pushSubscription'),
    $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return db;
}

export const mkUser = (n: number, displayName: string) => ({ id: id(n), email: `${displayName.toLowerCase()}@example.com`, displayName, avatarUrl: null });
export const acceptedFriends = (a: string, b: string) => ({ userLowId: a < b ? a : b, userHighId: a < b ? b : a, requesterId: a, status: 'ACCEPTED' });
