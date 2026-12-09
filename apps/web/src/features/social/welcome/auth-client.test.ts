import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthError, submitAuth } from './auth-client';

const values = { email: 'a@b.co', password: '0123456789', acceptTerms: true };
const user = { id: 'u1', displayName: '', avatarUrl: null, locale: 'en' };

function mockFetch(status: number, body?: unknown, rawText?: string) {
  const fn = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => { if (rawText !== undefined) throw new SyntaxError('not json'); return body; },
  }));
  vi.stubGlobal('fetch', fn);
  return fn;
}
afterEach(() => vi.unstubAllGlobals());

describe('submitAuth', () => {
  it('signup posts email, password and acceptTerms to /api/auth/signup', async () => {
    const f = mockFetch(201, user);
    await submitAuth('up', values);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/auth/signup');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.co', password: '0123456789', acceptTerms: true });
  });

  it('login posts only email and password to /api/auth/login', async () => {
    const f = mockFetch(200, user);
    await submitAuth('in', values);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/auth/login');
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.co', password: '0123456789' });
  });

  it('returns the CurrentUser on success', async () => {
    mockFetch(200, user);
    expect(await submitAuth('in', values)).toEqual(user);
  });

  it('throws an AuthError carrying the server message and status', async () => {
    mockFetch(401, { message: 'Wrong email or password.' });
    const err = await submitAuth('in', values).catch((e) => e);
    expect(err).toBeInstanceOf(AuthError);
    expect(err.message).toBe('Wrong email or password.');
    expect(err.status).toBe(401);
  });

  it('maps 429 to the friendly rate-limit message', async () => {
    mockFetch(429, { message: 'ThrottlerException: Too Many Requests' });
    const err = await submitAuth('in', values).catch((e) => e);
    expect(err.message).toBe('Too many attempts. Try again in a few minutes.');
  });

  it('falls back to a generic message when the error body is not JSON', async () => {
    mockFetch(502, undefined, '<html>Bad gateway</html>');
    const err = await submitAuth('up', values).catch((e) => e);
    expect(err.message).toBe('Something went wrong. Try again.');
    expect(err.status).toBe(502);
  });
});
