import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { ActivityListener } from '../src/social/activities/activity.listener';
import { ActivityService } from '../src/social/activities/activity.service';
import { createFakeDb, id, mkUser } from './helpers/fake-db';

const [ALEX, NORA, SAM, OUT] = [id(1), id(2), id(3), id(4)];
const base = { id: 'ev-1', userId: NORA, at: '2026-12-09T10:00:00.000Z', kind: 'workout_done', label: 'finished Lower 2', isMiss: false };

async function setup() {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam'), mkUser(4, 'Out')] });
  await db.group.create({ data: { name: 'Crew', members: { create: [{ userId: ALEX, role: 'OWNER' }, { userId: NORA }] } } });
  await db.group.create({ data: { name: 'Elsewhere', members: { create: [{ userId: OUT, role: 'OWNER' }, { userId: SAM }] } } });
  return { db, listener: new ActivityListener(db as never), svc: new ActivityService(db as never) };
}

describe('ActivityListener', () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => { s = await setup(); });

  it('stores a valid event', async () => {
    expect(await s.listener.handle({ ...base, ref: { workoutId: 'w1' } })).toBe(true);
    expect(s.db.tables.activityItem[0]).toMatchObject({ id: 'ev-1', userId: NORA, kind: 'workout_done', label: 'finished Lower 2', isMiss: false, workoutId: 'w1', recipeId: null });
    expect(s.db.tables.activityItem[0].at).toEqual(new Date('2026-12-09T10:00:00.000Z'));
  });
  it('stores the same event once', async () => {
    await s.listener.handle(base);
    await s.listener.handle(base);
    expect(s.db.tables.activityItem).toHaveLength(1);
  });
  it('drops events that are not valid: unknown kind, bad user id, bad date, empty label', async () => {
    for (const bad of [{ ...base, kind: 'weight_logged' }, { ...base, userId: 'nope' }, { ...base, at: 'yesterday' }, { ...base, label: '  ' }, null, 'x']) {
      expect(await s.listener.handle(bad)).toBe(false);
    }
    expect(s.db.tables.activityItem).toHaveLength(0);
  });
  it('drops a label that contains a weight or a calorie number', async () => {
    for (const label of ['reached 78.4 kg', 'ate 2,200 kcal', 'lost 3kg this month', 'burned 500 calories']) {
      expect(await s.listener.handle({ ...base, id: label, label })).toBe(false);
    }
    expect(s.db.tables.activityItem).toHaveLength(0);
  });
  it('keeps labels that only mention counts and times', async () => {
    expect(await s.listener.handle({ ...base, id: 'a', label: 'followed 3 of 3 meals yesterday' })).toBe(true);
    expect(await s.listener.handle({ ...base, id: 'b', label: 'hit the step target 5 days in a row' })).toBe(true);
  });
});

describe('ActivityService cheers', () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => { s = await setup(); await s.listener.handle(base); });
  const cheers = () => s.db.tables.activityCheer;

  it('a group-mate can cheer, once, even with two clicks at once', async () => {
    await s.svc.cheer(ALEX, 'ev-1');
    await Promise.all([s.svc.cheer(ALEX, 'ev-1'), s.svc.cheer(ALEX, 'ev-1')]);
    expect(cheers()).toHaveLength(1);
  });
  it('you cannot cheer yourself', async () => {
    await expect(s.svc.cheer(NORA, 'ev-1')).rejects.toBeInstanceOf(BadRequestException);
  });
  it('someone who shares no group with the person cannot see or cheer it', async () => {
    await expect(s.svc.cheer(SAM, 'ev-1')).rejects.toBeInstanceOf(NotFoundException);
    await expect(s.svc.uncheer(SAM, 'ev-1')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('an unknown activity is "not found"', async () => {
    await expect(s.svc.cheer(ALEX, 'nope')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('a nudge on a miss works only when its owner shares missed targets', async () => {
    await s.listener.handle({ ...base, id: 'miss-1', kind: 'meals_off_target', label: 'followed 0 of 3 meals', isMiss: true });
    await expect(s.svc.cheer(ALEX, 'miss-1')).rejects.toBeInstanceOf(NotFoundException);
    await s.svc.setSharing(NORA, true);
    await s.svc.cheer(ALEX, 'miss-1');
    expect(cheers()).toHaveLength(1);
  });
  it('uncheer removes only mine', async () => {
    await s.svc.cheer(ALEX, 'ev-1');
    s.db.tables.activityCheer.push({ itemId: 'ev-1', userId: SAM, createdAt: new Date() });
    await s.svc.uncheer(ALEX, 'ev-1');
    expect(cheers().map((c: any) => c.userId)).toEqual([SAM]);
  });
});

describe('ActivityService sharing', () => {
  it('is off by default and can be switched on and off', async () => {
    const s = await setup();
    expect(await s.svc.getSharing(ALEX)).toEqual({ shareMisses: false });
    expect(await s.svc.setSharing(ALEX, true)).toEqual({ shareMisses: true });
    expect(await s.svc.getSharing(ALEX)).toEqual({ shareMisses: true });
    await s.svc.setSharing(ALEX, false);
    expect(await s.svc.getSharing(ALEX)).toEqual({ shareMisses: false });
  });
});
