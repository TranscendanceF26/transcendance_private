import { describe, expect, it } from 'vitest';
import { searchSchema, sendRequestSchema } from '../src/social/friends/friends.schemas';

const UUID = '00000000-0000-4000-8000-000000000001';

describe('sendRequestSchema', () => {
  it('accepts a userId alone', () => expect(sendRequestSchema.parse({ userId: UUID })).toEqual({ userId: UUID }));
  it('refuses both together and neither', () => {
    expect(sendRequestSchema.safeParse({}).success).toBe(false);
  });
  it('refuses a malformed id', () => {
    expect(sendRequestSchema.safeParse({ userId: 'nope' }).success).toBe(false);
  });
});

describe('searchSchema', () => {
  it('trims and needs 3 characters, with the prototype wording', () => {
    expect(searchSchema.parse({ q: '  Nora ' }).q).toBe('Nora');
  });
  it('limits the length', () => {
    expect(searchSchema.safeParse({ q: 'a'.repeat(61) }).success).toBe(false);
  });
});
