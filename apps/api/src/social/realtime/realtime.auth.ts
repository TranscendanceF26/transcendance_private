// Owned by crew. Who may open a WebSocket: the same session cookie as the API, and only from our own web pages.
// The Origin check matters: browsers send cookies on cross-site WebSocket requests, so without it any website
// could open a socket as the signed-in user (cross-site WebSocket hijacking).
import type { CurrentUser } from '@stepzero/contracts';
import { readCookie } from '../../auth/cookies';
import { SESSION_COOKIE } from '../../auth/session.service';

export const WS_PATH = '/api/ws';

export type UpgradeResult = { ok: true; user: CurrentUser; token: string } | { ok: false; status: 401 | 403; reason: string };
type Headers = Record<string, string | string[] | undefined>;
// list-like headers (Origin, Host, X-Forwarded-Host): the first value. The Cookie header must be kept whole: its values may contain commas.
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim();
const whole = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join('; ') : v);

export function isWsPath(url: string | undefined): boolean {
  try { return new URL(url ?? '', 'http://localhost').pathname === WS_PATH; } catch { return false; }
}

/**
 * WS_ALLOWED_ORIGINS (comma separated, e.g. "https://localhost:8443,http://localhost:5173") when set; otherwise the Origin must
 * be the host the browser asked for (X-Forwarded-Host behind nginx, else Host). No Origin at all is refused: browsers always send one.
 */
export function originAllowed(origin: string | undefined, headers: Headers, allowedList: string): boolean {
  if (!origin) return false;
  const allowed = allowedList.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
  if (allowed.length) return allowed.includes(origin.replace(/\/$/, ''));
  try { return new URL(origin).host === (first(headers['x-forwarded-host']) ?? first(headers.host)); } catch { return false; }
}

/** The same switch as the dev guard: DEV_AUTH=true with a DEV_USER_ID, never in production. */
export function devBypassEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.DEV_AUTH === 'true' && env.NODE_ENV !== 'production' && !!env.DEV_USER_ID;
}

/**
 * `devUser`, given only when the dev bypass is on, answers for a request that has NO session cookie at all
 * (as the dev guard does for HTTP). A cookie that is present but invalid is still refused. The Origin check always applies.
 */
export async function authenticateUpgrade(
  req: { headers: Headers },
  sessions: { validate(token: string): Promise<CurrentUser | null> },
  allowedOrigins: string = process.env.WS_ALLOWED_ORIGINS ?? '',
  devUser?: () => Promise<CurrentUser | null>,
): Promise<UpgradeResult> {
  if (!originAllowed(first(req.headers.origin), req.headers, allowedOrigins)) return { ok: false, status: 403, reason: 'origin' };
  const token = readCookie(whole(req.headers.cookie), SESSION_COOKIE);
  if (!token) {
    const dev = devUser ? await devUser() : null;
    return dev ? { ok: true, user: dev, token: '' } : { ok: false, status: 401, reason: 'no session' }; // token '' = no session to re-check later
  }
  const user = await sessions.validate(token);
  return user ? { ok: true, user, token } : { ok: false, status: 401, reason: 'invalid session' };
}
