import { describe, expect, it } from 'vitest';
import { commentSchema, createGroupSchema, feedQuerySchema, postFieldsSchema, readPostFields } from '../src/social/groups/groups.schemas';

const U = '00000000-0000-4000-8000-000000000001';
const msg = (r: { success: boolean; error?: { issues: { message: string }[] } }) => (r.success ? null : r.error!.issues[0]?.message);

describe('createGroupSchema', () => {
  it('accepts a name and one friend, trimmed', () => {
    expect(createGroupSchema.parse({ name: '  42 Crew ', memberIds: [U] })).toEqual({ name: '42 Crew', memberIds: [U] });
  });
  it('uses the prototype wording for a short name and no friends', () => {
    expect(msg(createGroupSchema.safeParse({ name: 'a', memberIds: [U] }))).toBe('Give the group a name (2 characters or more).');
    expect(msg(createGroupSchema.safeParse({ name: 'Crew', memberIds: [] }))).toBe('Pick at least one friend.');
  });
  it('limits the name to 30 characters and members to 29', () => {
    expect(createGroupSchema.safeParse({ name: 'a'.repeat(31), memberIds: [U] }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: 'Crew', memberIds: Array(30).fill(U) }).success).toBe(false);
  });
  it('rejects ids that are not uuids', () => {
    expect(createGroupSchema.safeParse({ name: 'Crew', memberIds: ['nope'] }).success).toBe(false);
  });
});

describe('postFieldsSchema', () => {
  it('accepts text, trimmed, up to 500 characters', () => {
    expect(postFieldsSchema.parse({ text: '  hi ' }).text).toBe('hi');
    expect(postFieldsSchema.safeParse({ text: 'a'.repeat(501) }).success).toBe(false);
  });
  it('needs the recipe id and name together', () => {
    expect(postFieldsSchema.safeParse({ recipeId: 'fajita' }).success).toBe(false);
    expect(postFieldsSchema.safeParse({ recipeId: 'fajita', recipeName: 'Fajita skillet' }).success).toBe(true);
  });
  it('shares a workout or a meal, not both', () => {
    const workout = { name: 'Lower 2', stats: ['64 min'] };
    expect(postFieldsSchema.safeParse({ workout, recipeId: 'a', recipeName: 'b' }).success).toBe(false);
  });
  it('bounds the workout attachment', () => {
    expect(postFieldsSchema.safeParse({ workout: { name: 'x'.repeat(41), stats: [] } }).success).toBe(false);
    expect(postFieldsSchema.safeParse({ workout: { name: 'Lower', stats: Array(5).fill('a') } }).success).toBe(false);
    expect(postFieldsSchema.safeParse({ workout: { name: 'Lower', stats: ['x'.repeat(31)] } }).success).toBe(false);
  });
  it('drops unknown keys such as authorId or groupId', () => {
    expect(Object.keys(postFieldsSchema.parse({ text: 'hi', authorId: 'x', groupId: 'y' }))).toEqual(['text']);
  });
});

describe('readPostFields (multipart strings)', () => {
  it('keeps the known text fields and parses the workout JSON', () => {
    const out = readPostFields({ text: 'hi', workout: JSON.stringify({ name: 'Lower', stats: [] }), other: 'x' });
    expect(out).toEqual({ text: 'hi', workout: { name: 'Lower', stats: [] } });
  });
  it('ignores empty fields', () => expect(readPostFields({ text: '', recipeId: '' })).toEqual({}));
  it('turns broken JSON into a value the schema refuses, not a crash', () => {
    const out = readPostFields({ workout: '{nope' });
    expect(postFieldsSchema.safeParse(out).success).toBe(false);
  });
});

describe('commentSchema and feedQuerySchema', () => {
  it('needs a comment of 1 to 300 characters', () => {
    expect(msg(commentSchema.safeParse({ text: '  ' }))).toBe('Write a comment.');
    expect(commentSchema.safeParse({ text: 'a'.repeat(301) }).success).toBe(false);
  });
  it('defaults the feed limit to 20, caps it at 50 and reads numbers from strings', () => {
    expect(feedQuerySchema.parse({}).limit).toBe(20);
    expect(feedQuerySchema.parse({ limit: '10' }).limit).toBe(10);
    expect(feedQuerySchema.safeParse({ limit: '51' }).success).toBe(false);
    expect(feedQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
  });
  it('validates the author filter as an id; the cursor is checked by the service', () => {
    expect(feedQuerySchema.safeParse({ author: 'nope' }).success).toBe(false);
    expect(feedQuerySchema.safeParse({ author: U, cursor: '2026-12-09T10:00:00.000Z|abc' }).success).toBe(true);
    expect(feedQuerySchema.safeParse({ cursor: 'x'.repeat(101) }).success).toBe(false);
  });
  it('filters by kind, all by default', () => {
    expect(feedQuerySchema.parse({}).kind).toBe('all');
    expect(feedQuerySchema.parse({ kind: 'event' }).kind).toBe('event');
    expect(feedQuerySchema.safeParse({ kind: 'photo' }).success).toBe(false);
  });
});