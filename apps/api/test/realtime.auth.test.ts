import { describe, expect, it, vi } from 'vitest';
import { authenticateUpgrade, devBypassEnabled, isWsPath, originAllowed } from '../src/social/realtime/realtime.auth';

const user = { id: 'u1', displayName: 'Alex', avatarUrl: null, locale: 'en' as const };
const sessions = (u: typeof user | null = user) => ({ validate: vi.fn(async () => u) });
const req = (headers: Record<string, string>) => ({ headers });

describe('isWsPath', () => {
  it('matches /api/ws, with or without a query string, and nothing else', () => {
    expect(isWsPath('/api/ws')).toBe(true);
    expect(isWsPath('/api/ws?x=1')).toBe(true);
    for (const u of ['/api/ws/', '/api/wsx', '/ws', '/api/me', '/', undefined, '']) expect(isWsPath(u)).toBe(false);
  });
});

describe('originAllowed', () => {
  it('without a configured list, the Origin must be the host that was asked for', () => {
    expect(originAllowed('https://localhost:8443', { host: 'localhost:8443' }, '')).toBe(true);
    expect(originAllowed('https://evil.example', { host: 'localhost:8443' }, '')).toBe(false);
  });
  it('behind nginx it compares with X-Forwarded-Host', () => {
    expect(originAllowed('https://stepzero.example', { host: 'api:3000', 'x-forwarded-host': 'stepzero.example' }, '')).toBe(true);
    expect(originAllowed('https://stepzero.example', { host: 'api:3000' }, '')).toBe(false);
  });
  it('with WS_ALLOWED_ORIGINS, only those origins (trailing slash ignored)', () => {
    const list = 'https://localhost:8443, http://localhost:5173/';
    expect(originAllowed('http://localhost:5173', { host: 'x' }, list)).toBe(true);
    expect(originAllowed('https://localhost:8443/', { host: 'x' }, list)).toBe(true);
    expect(originAllowed('https://evil.example', { host: 'evil.example' }, list)).toBe(false); // the host header cannot override the list
  });
  it('refuses a missing or malformed Origin', () => {
    expect(originAllowed(undefined, { host: 'localhost' }, '')).toBe(false);
    expect(originAllowed('null', { host: 'localhost' }, '')).toBe(false);
    expect(originAllowed('not a url', { host: 'localhost' }, '')).toBe(false);
  });
  it('does not accept a look-alike host', () => {
    expect(originAllowed('https://localhost:8443.evil.com', { host: 'localhost:8443' }, '')).toBe(false);
  });
});

describe('authenticateUpgrade', () => {
  const good = { origin: 'https://localhost:8443', host: 'localhost:8443', cookie: 'a=1; sz_session=tok123' };

  it('accepts a signed-in user coming from our own page, and returns the token for later checks', async () => {
    const s = sessions();
    expect(await authenticateUpgrade(req(good), s, '')).toEqual({ ok: true, user, token: 'tok123' });
    expect(s.validate).toHaveBeenCalledWith('tok123');
  });
  it('403 for another site, even with a valid cookie, and the session is not even looked up', async () => {
    const s = sessions();
    expect(await authenticateUpgrade(req({ ...good, origin: 'https://evil.example' }), s, '')).toMatchObject({ ok: false, status: 403 });
    expect(s.validate).not.toHaveBeenCalled();
  });
  it('403 without an Origin', async () => {
    const { origin: _o, ...noOrigin } = good;
    expect(await authenticateUpgrade(req(noOrigin), sessions(), '')).toMatchObject({ ok: false, status: 403 });
  });
  it('401 without the session cookie, or with a session that is not valid any more', async () => {
    expect(await authenticateUpgrade(req({ ...good, cookie: 'a=1' }), sessions(), '')).toMatchObject({ ok: false, status: 401 });
    expect(await authenticateUpgrade(req({ origin: good.origin, host: good.host }), sessions(), '')).toMatchObject({ ok: false, status: 401 });
    expect(await authenticateUpgrade(req(good), sessions(null), '')).toMatchObject({ ok: false, status: 401, reason: 'invalid session' });
  });
  it('finds the cookie even when another cookie contains a comma', async () => {
    expect(await authenticateUpgrade(req({ ...good, cookie: 'theme=a,b; sz_session=tok123' }), sessions(), '')).toMatchObject({ ok: true, token: 'tok123' });
  });
  it('401 on a malformed cookie, never an error', async () => {
    expect(await authenticateUpgrade(req({ ...good, cookie: 'sz_session=%E0%A4%A' }), sessions(), '')).toMatchObject({ ok: false, status: 401 });
  });
});

describe('dev bypass', () => {
  const good = { origin: 'https://localhost:8443', host: 'localhost:8443' };
  const devUser = { id: 'dev', displayName: 'Dev', avatarUrl: null, locale: 'en' as const };

  it('is on only with DEV_AUTH=true and a DEV_USER_ID, and never in production', () => {
    expect(devBypassEnabled({ DEV_AUTH: 'true', DEV_USER_ID: 'x' })).toBe(true);
    expect(devBypassEnabled({ DEV_AUTH: 'true', DEV_USER_ID: 'x', NODE_ENV: 'development' })).toBe(true);
    expect(devBypassEnabled({ DEV_AUTH: 'true', DEV_USER_ID: 'x', NODE_ENV: 'production' })).toBe(false);
    expect(devBypassEnabled({ DEV_AUTH: 'true' })).toBe(false);
    expect(devBypassEnabled({ DEV_USER_ID: 'x' })).toBe(false);
    expect(devBypassEnabled({ DEV_AUTH: 'false', DEV_USER_ID: 'x' })).toBe(false);
    expect(devBypassEnabled({})).toBe(false);
  });
  it('lets a request without any session cookie in as the dev user, with an empty token (nothing to re-check)', async () => {
    expect(await authenticateUpgrade(req(good), sessions(null), '', async () => devUser)).toEqual({ ok: true, user: devUser, token: '' });
  });
  it('does nothing when the bypass is off', async () => {
    expect(await authenticateUpgrade(req(good), sessions(null), '')).toMatchObject({ ok: false, status: 401, reason: 'no session' });
  });
  it('still refuses when the dev user is not in the database', async () => {
    expect(await authenticateUpgrade(req(good), sessions(null), '', async () => null)).toMatchObject({ ok: false, status: 401 });
  });
  it('a cookie that is present but invalid is refused, not replaced by the dev user', async () => {
    const r = await authenticateUpgrade(req({ ...good, cookie: 'sz_session=stale' }), sessions(null), '', async () => devUser);
    expect(r).toMatchObject({ ok: false, status: 401, reason: 'invalid session' });
  });
  it('a real session wins over the bypass', async () => {
    const r = await authenticateUpgrade(req({ ...good, cookie: 'sz_session=tok' }), sessions(), '', async () => devUser);
    expect(r).toMatchObject({ ok: true, user, token: 'tok' });
  });
  it('the Origin check still applies', async () => {
    expect(await authenticateUpgrade(req({ origin: 'https://evil.example', host: 'localhost:8443' }), sessions(null), '', async () => devUser)).toMatchObject({ ok: false, status: 403 });
  });
});
