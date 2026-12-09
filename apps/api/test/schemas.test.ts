// Owned by crew
import { describe, expect, it } from 'vitest';
import { loginSchema, signupSchema, updateProfileSchema } from '../src/auth/schemas';

const validSignup = { email: 'alex@example.com', password: '0123456789', acceptTerms: true };

/** First issue message of a failed parse, or null when it parsed. */
function firstError(r: { success: boolean; error?: { issues: { message: string }[] } }) {
  return r.success ? null : r.error!.issues[0]?.message;
}

describe('signupSchema', () => {
  it('accepts a valid signup', () => {
    expect(signupSchema.parse(validSignup)).toEqual(validSignup);
  });

  describe('email', () => {
    it('trims and lowercases', () => {
      expect(signupSchema.parse({ ...validSignup, email: '  Alex@Example.COM ' }).email).toBe('alex@example.com');
    });
    it.each(['', 'nope', 'a@b', '@example.com', 'alex@', 'a b@example.com'])('rejects %j', (email) => {
      expect(firstError(signupSchema.safeParse({ ...validSignup, email }))).toBe('Enter a valid email address.');
    });
    it('rejects an email longer than 254 characters', () => {
      const email = `${'a'.repeat(250)}@example.com`;
      expect(signupSchema.safeParse({ ...validSignup, email }).success).toBe(false);
    });
    it('rejects a missing or non-string email', () => {
      expect(signupSchema.safeParse({ password: validSignup.password, acceptTerms: true }).success).toBe(false);
      expect(signupSchema.safeParse({ ...validSignup, email: 42 }).success).toBe(false);
    });
  });

  describe('password', () => {
    it('accepts exactly 10 characters', () => {
      expect(signupSchema.safeParse({ ...validSignup, password: 'x'.repeat(10) }).success).toBe(true);
    });
    it('rejects 9 characters with the prototype wording', () => {
      expect(firstError(signupSchema.safeParse({ ...validSignup, password: 'x'.repeat(9) }))).toBe('Password must be at least 10 characters.');
    });
    it('accepts 128 characters and rejects 129', () => {
      expect(signupSchema.safeParse({ ...validSignup, password: 'x'.repeat(128) }).success).toBe(true);
      expect(firstError(signupSchema.safeParse({ ...validSignup, password: 'x'.repeat(129) }))).toBe('Password is too long.');
    });
    it('does not trim or alter the password', () => {
      expect(signupSchema.parse({ ...validSignup, password: '  spaces kept  ' }).password).toBe('  spaces kept  ');
    });
    it('rejects a missing password', () => {
      expect(signupSchema.safeParse({ email: validSignup.email, acceptTerms: true }).success).toBe(false);
    });
  });

  describe('acceptTerms (18+, Terms and Privacy Policy)', () => {
    it('must be true', () => {
      expect(firstError(signupSchema.safeParse({ ...validSignup, acceptTerms: false }))).toBe('Please confirm you are 18+ and accept the terms.');
    });
    it('is required and must be a real boolean', () => {
      expect(signupSchema.safeParse({ email: validSignup.email, password: validSignup.password }).success).toBe(false);
      expect(signupSchema.safeParse({ ...validSignup, acceptTerms: 'true' }).success).toBe(false);
      expect(signupSchema.safeParse({ ...validSignup, acceptTerms: 1 }).success).toBe(false);
    });
  });

  it('reports issues in the form order: email, password, terms', () => {
    const r = signupSchema.safeParse({ email: 'x', password: '1', acceptTerms: false });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues.map((i) => i.path[0])).toEqual(['email', 'password', 'acceptTerms']);
  });

  it('drops unknown keys (no mass assignment of passwordHash, id, ...)', () => {
    const out = signupSchema.parse({ ...validSignup, passwordHash: 'x', id: 'y', displayName: 'z' });
    expect(Object.keys(out).sort()).toEqual(['acceptTerms', 'email', 'password']);
  });

  it('rejects a non-object body', () => {
    for (const body of [null, undefined, 'x', 42, []]) expect(signupSchema.safeParse(body).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts valid credentials and normalises the email', () => {
    expect(loginSchema.parse({ email: ' Alex@Example.com', password: 'whatever' })).toEqual({ email: 'alex@example.com', password: 'whatever' });
  });
  it('does not enforce the 10-character rule (that is a signup rule)', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
  });
  it('rejects an empty password with its own message', () => {
    expect(firstError(loginSchema.safeParse({ email: 'a@b.co', password: '' }))).toBe('Enter your password.');
  });
  it('rejects a password over 128 characters', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x'.repeat(129) }).success).toBe(false);
  });
  it('rejects a bad email', () => {
    expect(firstError(loginSchema.safeParse({ email: 'nope', password: 'x' }))).toBe('Enter a valid email address.');
  });
  it('ignores acceptTerms and any other extra key', () => {
    const out = loginSchema.parse({ email: 'a@b.co', password: 'x', acceptTerms: false, admin: true });
    expect(Object.keys(out).sort()).toEqual(['email', 'password']);
  });
});

describe('updateProfileSchema', () => {
  it('accepts a name and trims it', () => {
    expect(updateProfileSchema.parse({ displayName: '  Alex ' })).toEqual({ displayName: 'Alex' });
  });
  it('accepts a locale alone', () => {
    expect(updateProfileSchema.parse({ locale: 'fr' })).toEqual({ locale: 'fr' });
  });
  it('accepts both together', () => {
    expect(updateProfileSchema.parse({ displayName: 'Alex', locale: 'es' })).toEqual({ displayName: 'Alex', locale: 'es' });
  });
  it.each(['en', 'fr', 'es'])('accepts locale %s', (locale) => {
    expect(updateProfileSchema.safeParse({ locale }).success).toBe(true);
  });
  it.each(['de', 'EN', '', 'fr-FR'])('rejects locale %j', (locale) => {
    expect(updateProfileSchema.safeParse({ locale }).success).toBe(false);
  });
  it('accepts a 40-character name and rejects 41', () => {
    expect(updateProfileSchema.safeParse({ displayName: 'a'.repeat(40) }).success).toBe(true);
    expect(firstError(updateProfileSchema.safeParse({ displayName: 'a'.repeat(41) }))).toBe('Name is too long (40 characters max).');
  });
  it('rejects an empty or blank name', () => {
    expect(firstError(updateProfileSchema.safeParse({ displayName: '' }))).toBe('Enter your first name.');
    expect(firstError(updateProfileSchema.safeParse({ displayName: '    ' }))).toBe('Enter your first name.');
  });
  it('rejects an empty body', () => {
    expect(firstError(updateProfileSchema.safeParse({}))).toBe('Nothing to update.');
  });
  it('rejects a body that only has unknown keys (they are dropped, nothing is left)', () => {
    expect(firstError(updateProfileSchema.safeParse({ email: 'x@y.co', avatarUrl: 'http://evil' }))).toBe('Nothing to update.');
  });
  it('cannot be used to change email, avatar or id', () => {
    const out = updateProfileSchema.parse({ displayName: 'Alex', email: 'x@y.co', id: 'other', avatarUrl: 'x' });
    expect(out).toEqual({ displayName: 'Alex' });
  });
});
