// Owned by platform. Public API keys against a real Postgres (migrated): `pnpm test:db`. Fresh users, deleted at the end.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/platform/prisma.service';
import { ApiKeys, hashKey, MAX_KEYS } from '../src/platform/public-api/api-keys.service';

const db = new PrismaService();
const keys = new ApiKeys(db);
const alex = randomUUID(), sam = randomUUID(), gone = randomUUID();

beforeAll(async () => {
  for (const id of [alex, sam, gone]) await db.user.create({ data: { id, email: `test-${id}@stepzero.local`, displayName: 'Test' } });
});
afterAll(async () => {
  await db.apiKey.deleteMany({ where: { userId: { in: [alex, sam, gone] } } });
  await db.user.deleteMany({ where: { id: { in: [alex, sam, gone] } } });
  await db.$disconnect();
});

describe('ApiKeys', () => {
  it('shows the key once and stores only its hash', async () => {
    const k = await keys.create(alex, 'My script');
    expect(k.key).toMatch(/^sz_[A-Za-z0-9_-]{43}$/);
    expect(k.prefix).toBe(k.key.slice(0, 10));
    const row = await db.apiKey.findUniqueOrThrow({ where: { id: k.id } });
    expect(row.keyHash).toBe(hashKey(k.key));
    expect(JSON.stringify(row)).not.toContain(k.key);
    const listed = await keys.list(alex);
    expect(listed.map((x) => x.id)).toContain(k.id);
    expect(JSON.stringify(listed)).not.toContain(k.key);
    expect(JSON.stringify(listed)).not.toContain(row.keyHash);
  });

  it('verifies a key as its owner and records when it was used', async () => {
    const k = await keys.create(alex, 'Verify');
    const v = await keys.verify(k.key);
    expect(v).toMatchObject({ keyId: k.id, user: { id: alex, displayName: 'Test' } });
    expect((await db.apiKey.findUniqueOrThrow({ where: { id: k.id } })).lastUsedAt).not.toBeNull();
    expect(await keys.verify(`${k.key}x`)).toBeNull();
    expect(await keys.verify('not-a-key')).toBeNull();
  });

  it("revokes a key for good, and only its owner can", async () => {
    const k = await keys.create(alex, 'Revoke');
    await expect(keys.revoke(sam, k.id)).rejects.toThrow('No such key.');
    expect(await keys.verify(k.key)).not.toBeNull();
    await keys.revoke(alex, k.id);
    expect(await keys.verify(k.key)).toBeNull();
    await expect(keys.revoke(alex, k.id)).rejects.toThrow('No such key.');
  });

  it("refuses and deletes the key of a user who no longer exists", async () => {
    const k = await keys.create(gone, 'Orphan');
    await db.user.delete({ where: { id: gone } });
    expect(await keys.verify(k.key)).toBeNull();
    expect(await db.apiKey.count({ where: { id: k.id } })).toBe(0);
  });

  it(`stops at ${MAX_KEYS} keys a user`, async () => {
    for (let i = 0; i < MAX_KEYS; i++) await keys.create(sam, `Key ${i}`);
    await expect(keys.create(sam, 'One too many')).rejects.toThrow(`At most ${MAX_KEYS} keys`);
  });
});
