// Owned by platform. GDPR export and deletion against a real Postgres (migrated and seeded): `pnpm test:db`.
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DiscoveryService } from '@nestjs/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { onboardingInput } from '@stepzero/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashToken } from '../src/auth/session.service';
import { Gdpr } from '../src/platform/gdpr/gdpr.service';
import { PlatformUserData } from '../src/platform/gdpr/platform-user-data';
import type { Mail, Mailer } from '../src/platform/mailer';
import { PrismaService } from '../src/platform/prisma.service';
import { ApiKeys } from '../src/platform/public-api/api-keys.service';
import { Activity } from '../src/plan/activity';
import type { OpenFoodFacts } from '../src/plan/open-food-facts';
import { PlanEngine } from '../src/plan/plan-engine';
import { PlanUserData } from '../src/plan/plan-user-data';
import { ShopProducts } from '../src/plan/shop-products';

const db = new PrismaService();
const engine = new PlanEngine(db, new ShopProducts(db, { facts: async () => null } as unknown as OpenFoodFacts), new Activity(new EventEmitter2()));
const sent: Mail[] = [];
const mailer = { send: async (m: Mail) => (sent.push(m), true) } as unknown as Mailer;
const plan = new PlanUserData(db), platform = new PlatformUserData(db);
// The same instance twice (an alias), something else, and an empty wrapper: providers() must keep each provider once.
const discovery = { getProviders: () => [platform, plan, platform, { pillar: 'plan' }, undefined].map((instance) => ({ instance })) } as unknown as DiscoveryService;
const gdpr = new Gdpr(db, discovery, mailer);

const alex = randomUUID(), sam = randomUUID();
const email = `alex-${alex}@stepzero.local`;
let key = '';
// crew's files, in folders of our own: Alex's avatar and post photo must go with the account, Sam's post photo stays
const files = mkdtempSync(path.join(tmpdir(), 'stepzero-gdpr-'));
process.env.AVATAR_DIR = path.join(files, 'avatars');
process.env.POST_PHOTO_DIR = path.join(files, 'posts');
const group = randomUUID(), alexPost = randomUUID(), samPost = randomUUID();
const avatar = `${alex}-${randomBytes(8).toString('hex')}.webp`;
const photo = (post: string) => path.join(process.env.POST_PHOTO_DIR!, `${post}.webp`);

beforeAll(async () => {
  await db.user.create({ data: { id: alex, email, displayName: 'Alex', passwordHash: '$argon2id$not-a-real-hash' } });
  await db.user.create({ data: { id: sam, email: `sam-${sam}@stepzero.local`, displayName: 'Sam' } });
  await engine.onboard(alex, onboardingInput.parse({
    sex: 'f', birthYear: 1995, heightCm: 168, weightKg: 64, job: 'desk', goal: 'muscle', usualSteps: 8000, diet: 'omnivore',
    allergens: [], dislikes: [], maxMinutes: 45, mealsPerDay: 2, weeklyBudgetEur: 90, store: null, trainingDays: [0, 2, 4],
  }));
  await db.session.create({ data: { userId: alex, tokenHash: hashToken(randomUUID()), expiresAt: new Date(Date.now() + 86_400_000) } });
  const [low, high] = [alex, sam].sort();
  await db.friendship.create({ data: { userLowId: low!, userHighId: high!, requesterId: alex, status: 'ACCEPTED', acceptedAt: new Date() } });
  key = (await new ApiKeys(db).create(alex, 'Export test')).key;
  await db.group.create({ data: { id: group, name: 'GDPR test', members: { create: [{ userId: alex, role: 'OWNER' }, { userId: sam, role: 'MEMBER' }] } } });
  await db.post.create({ data: { id: alexPost, groupId: group, authorId: alex, body: 'Leg day', hasPhoto: true } });
  await db.post.create({ data: { id: samPost, groupId: group, authorId: sam, body: 'Rest day', hasPhoto: true } });
  mkdirSync(process.env.AVATAR_DIR!, { recursive: true });
  mkdirSync(process.env.POST_PHOTO_DIR!, { recursive: true });
  writeFileSync(path.join(process.env.AVATAR_DIR!, avatar), 'webp');
  for (const post of [alexPost, samPost]) writeFileSync(photo(post), 'webp');
  await db.user.update({ where: { id: alex }, data: { avatarUrl: `/api/avatars/${avatar}` } });
});
afterAll(async () => {
  await db.group.deleteMany({ where: { id: group } });
  rmSync(files, { recursive: true, force: true });
  await db.apiKey.deleteMany({ where: { userId: { in: [alex, sam] } } });
  await db.user.deleteMany({ where: { id: { in: [alex, sam] } } });
  await db.$disconnect();
});

describe('GDPR', () => {
  it('finds each pillar provider once, in pillar order', () => {
    expect(gdpr.providers()).toEqual([plan, platform]);
  });

  it('exports the account, every pillar and crew data, never a password or key hash, and emails the user', async () => {
    const { data, emailed } = await gdpr.export(alex, new Date(Date.UTC(2026, 11, 10, 9)));
    const json = JSON.stringify(data);
    expect(emailed).toBe(true);
    expect(data).toMatchObject({ exportedAt: '2026-12-10T09:00:00.000Z', account: { email, displayName: 'Alex' } });
    expect((data.plan as { profile: unknown }).profile).not.toBeNull();
    expect((data.platform as { apiKeys: unknown[] }).apiKeys).toHaveLength(1);
    expect((data.crew as { friends: unknown[] }).friends).toEqual([expect.objectContaining({ friend: 'Sam', status: 'ACCEPTED', requestedByMe: true })]);
    expect(json).not.toContain('argon2');
    expect(json).not.toContain('keyHash');
    expect(json).not.toContain(key);
    expect(json).not.toContain(`sam-${sam}`); // a friend appears by first name, not by email
    expect(sent.at(-1)).toMatchObject({ to: email, subject: 'Your Stepzero data export' });
    expect(sent.at(-1)!.text).toContain('Thu, 10 Dec 2026 09:00:00 UTC');
  });

  it('deletes the account and everything that hangs off it, leaves others alone, and emails the user', async () => {
    const { emailed } = await gdpr.deleteAccount(alex);
    expect(emailed).toBe(true);
    expect(await db.user.count({ where: { id: alex } })).toBe(0);
    expect(await db.session.count({ where: { userId: alex } })).toBe(0);
    expect(await db.apiKey.count({ where: { userId: alex } })).toBe(0);
    expect(await db.profile.count({ where: { userId: alex } })).toBe(0);
    expect(await db.dailyLog.count({ where: { userId: alex } })).toBe(0);
    expect(await db.friendship.count({ where: { OR: [{ userLowId: alex }, { userHighId: alex }] } })).toBe(0);
    expect(await db.user.count({ where: { id: sam } })).toBe(1);
    expect(existsSync(path.join(process.env.AVATAR_DIR!, avatar))).toBe(false);
    expect(existsSync(photo(alexPost))).toBe(false);
    expect(existsSync(photo(samPost))).toBe(true);
    expect(await db.post.count({ where: { id: samPost } })).toBe(1);
    expect(sent.at(-1)).toMatchObject({ to: email, subject: 'Your Stepzero account was deleted' });
    expect(await new ApiKeys(db).verify(key)).toBeNull();
  });

  it('answers 404 for an account that is already gone', async () => {
    await expect(gdpr.deleteAccount(alex)).rejects.toThrow('No such account.');
    await expect(gdpr.export(alex)).rejects.toThrow('No such account.');
  });
});
