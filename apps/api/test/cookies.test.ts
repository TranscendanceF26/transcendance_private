// Owned by crew
import { describe, expect, it } from 'vitest';
import { readCookie } from '../src/auth/cookies';

describe('readCookie', () => {
  it('finds the cookie among several', () => {
    expect(readCookie('a=1; sz_session=tok; b=2', 'sz_session')).toBe('tok');
  });
  it('finds it first and last in the header', () => {
    expect(readCookie('sz_session=first; a=1', 'sz_session')).toBe('first');
    expect(readCookie('a=1; sz_session=last', 'sz_session')).toBe('last');
  });
  it('works with no space after the semicolon and with extra spaces', () => {
    expect(readCookie('a=1;sz_session=tok', 'sz_session')).toBe('tok');
    expect(readCookie('a=1;   sz_session = tok  ', 'sz_session')).toBe('tok');
  });
  it('returns null when the cookie is absent', () => {
    expect(readCookie('a=1; b=2', 'sz_session')).toBeNull();
  });
  it('returns null for a missing or empty header', () => {
    expect(readCookie(undefined, 'sz_session')).toBeNull();
    expect(readCookie('', 'sz_session')).toBeNull();
  });
  it('matches the exact name only, not a prefix or a suffix', () => {
    expect(readCookie('xsz_session=a; sz_session_old=b', 'sz_session')).toBeNull();
  });
  it('keeps "=" characters inside the value', () => {
    expect(readCookie('sz_session=abc=def==', 'sz_session')).toBe('abc=def==');
  });
  it('decodes a percent-encoded value', () => {
    expect(readCookie('sz_session=a%20b%2Fc', 'sz_session')).toBe('a b/c');
  });
  it('returns null (does not throw) on malformed percent-encoding', () => {
    expect(() => readCookie('sz_session=%E0%A4%A', 'sz_session')).not.toThrow();
    expect(readCookie('sz_session=%E0%A4%A', 'sz_session')).toBeNull();
  });
  it('returns an empty string for a cookie with an empty value', () => {
    expect(readCookie('sz_session=', 'sz_session')).toBe('');
  });
  it('ignores parts without "=" and parts that start with "="', () => {
    expect(readCookie('garbage; =x; sz_session=tok', 'sz_session')).toBe('tok');
  });
});
