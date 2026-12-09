import { describe, expect, it } from 'vitest';
import { validateAuth } from './auth-validation';

const ok = { email: 'a@b.co', password: '0123456789', acceptTerms: true };

describe('validateAuth', () => {
  it('accepts valid signup and login values', () => {
    expect(validateAuth('up', ok)).toBe('');
    expect(validateAuth('in', { ...ok, acceptTerms: false })).toBe('');
  });
  it('reports errors in the prototype order, with its wording', () => {
    expect(validateAuth('up', { email: 'x', password: '1', acceptTerms: false })).toBe('Enter a valid email address.');
    expect(validateAuth('up', { ...ok, password: '123' })).toBe('Password must be at least 10 characters.');
    expect(validateAuth('up', { ...ok, acceptTerms: false })).toBe('Please confirm you are 18+ and accept the terms.');
  });
});
