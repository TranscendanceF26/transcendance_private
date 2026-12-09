// Owned by crew
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashToken, SESSION_DAYS, SessionService, toCurrentUser } from '../src/auth/session.service';

interface Row { id: string; tokenHash: string; userId: string; expiresAt: Date }

// The DB user carries fields that must never leak into a CurrentUser.
const dbUser = { id: 'u1', email: 'alex@example.com', passwordHash: '$argon2id$secret', displayName: 'Alex', avatarUrl: null, locale: 'fr' };

function fakePrisma() {
  const rows: Row[] = [];
  return {
    rows,
    session: {
      create: async ({ data }: { data: Omit<Row, 'id'> }) => { rows.push({ id: String(rows.length + 1), ...data }); },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        const r = rows.find((x) => x.tokenHash === where.tokenHash);
        return r ? { ...r, user: dbUser } : null;
      },
      deleteMany: async ({ where }: { where: { id?: string; tokenHash?: string } }) => {
        for (let i = rows.length - 1; i >= 0; i--) {
          if ((where.id !== undefined && rows[i].id === where.id) || (where.tokenHash !== undefined && rows[i].tokenHash === where.tokenHash)) rows.splice(i, 1);
        }
      },
    },
  };
}

describe('hashToken', () => {
  it('is a deterministic 64-char hex SHA-256', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});

describe('toCurrentUser', () => {
  it('keeps only the CurrentUser fields', () => {
    expect(toCurrentUser(dbUser)).toEqual({ id: 'u1', displayName: 'Alex', avatarUrl: null, locale: 'fr' });
  });
});

describe('SessionService', () => {
  let db: ReturnType<typeof fakePrisma>;
  let s: SessionService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
    db = fakePrisma();
    s = new SessionService(db as never);
  });
  afterEach(() => vi.useRealTimers());

  describe('create', () => {
    it('stores only the hash of the token, never the token', async () => {
      const { token } = await s.create('u1');
      expect(db.rows).toHaveLength(1);
      expect(db.rows[0].tokenHash).toBe(hashToken(token));
      expect(JSON.stringify(db.rows)).not.toContain(token);
    });
    it('makes a 256-bit url-safe token, different every time', async () => {
      const a = await s.create('u1');
      const b = await s.create('u1');
      expect(a.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(a.token).not.toBe(b.token);
    });
    it(`expires in ${SESSION_DAYS} days`, async () => {
      const { expiresAt } = await s.create('u1');
      expect(expiresAt.getTime() - Date.now()).toBe(SESSION_DAYS * 86_400_000);
      expect(db.rows[0].expiresAt).toEqual(expiresAt);
    });
    it('links the session to the user', async () => {
      await s.create('u1');
      expect(db.rows[0].userId).toBe('u1');
    });
  });

  describe('validate', () => {
    it('returns the CurrentUser of a live session, without email or password hash', async () => {
      const { token } = await s.create('u1');
      const user = await s.validate(token);
      expect(user).toEqual({ id: 'u1', displayName: 'Alex', avatarUrl: null, locale: 'fr' });
      expect(user).not.toHaveProperty('passwordHash');
      expect(user).not.toHaveProperty('email');
    });
    it('rejects an unknown token', async () => {
      expect(await s.validate('nope')).toBeNull();
    });
    it('rejects the stored hash used as a token', async () => {
      await s.create('u1');
      expect(await s.validate(db.rows[0].tokenHash)).toBeNull();
    });
    it('is still valid the last millisecond before expiry', async () => {
      const { token } = await s.create('u1');
      vi.setSystemTime(db.rows[0].expiresAt.getTime() - 1);
      expect(await s.validate(token)).not.toBeNull();
    });
    it('rejects at the exact expiry instant and deletes the row', async () => {
      const { token } = await s.create('u1');
      vi.setSystemTime(db.rows[0].expiresAt.getTime());
      expect(await s.validate(token)).toBeNull();
      expect(db.rows).toHaveLength(0);
    });
    it('rejects long after expiry', async () => {
      const { token } = await s.create('u1');
      vi.setSystemTime(Date.now() + 365 * 86_400_000);
      expect(await s.validate(token)).toBeNull();
    });
  });

  describe('revoke', () => {
    it('logs the session out', async () => {
      const { token } = await s.create('u1');
      await s.revoke(token);
      expect(await s.validate(token)).toBeNull();
      expect(db.rows).toHaveLength(0);
    });
    it('only removes that session, not the same user\'s other sessions', async () => {
      const a = await s.create('u1');
      const b = await s.create('u1');
      await s.revoke(a.token);
      expect(await s.validate(a.token)).toBeNull();
      expect(await s.validate(b.token)).not.toBeNull();
    });
    it('does nothing for an unknown token', async () => {
      await s.create('u1');
      await expect(s.revoke('nope')).resolves.toBeUndefined();
      expect(db.rows).toHaveLength(1);
    });
  });
});
