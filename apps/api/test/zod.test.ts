// Owned by crew
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { signupSchema } from '@stepzero/contracts';
import { parseBody } from '../src/auth/zod';

describe('parseBody', () => {
  it('returns the parsed, normalised data', () => {
    expect(parseBody(signupSchema, { email: 'A@B.co', password: '0123456789', acceptTerms: true }).email).toBe('a@b.co');
  });

  it('throws a 400 with one message per field, first issue wins', () => {
    try {
      parseBody(signupSchema, { email: 'x', password: '1', acceptTerms: false });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(BadRequestException);
      const res = (e as BadRequestException).getResponse() as { message: string; errors: Record<string, string> };
      expect(res.message).toBe('Enter a valid email address.');
      expect(res.errors).toEqual({
        email: 'Enter a valid email address.',
        password: 'Password must be at least 10 characters.',
        acceptTerms: 'Please confirm you are 18+ and accept the terms.',
      });
    }
  });

  it('throws a 400 on a body that is not an object', () => {
    expect(() => parseBody(signupSchema, null)).toThrow(BadRequestException);
  });
});
