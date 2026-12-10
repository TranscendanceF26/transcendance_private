// Owned by platform. Sign-in for the MCP connector (MCP authorization spec): /mcp needs an OAuth access token from
// Stepzero's authorization server (the API, /api/oauth). Without one, a 401 points the client (Claude) to this
// resource's metadata, which names the authorization server; Claude then registers, signs the person in, and comes
// back with a token. Every API call a tool makes runs as that person (the token travels in AsyncLocalStorage).
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const appUrl = () => (process.env.APP_URL ?? 'https://localhost:8443').replace(/\/+$/, '');
export const mcpUrl = () => process.env.MCP_PUBLIC_URL ?? `${appUrl()}/mcp`;
export const resourceMetadataUrl = () => `${appUrl()}/.well-known/oauth-protected-resource/mcp`;

/** RFC 9728: who protects /mcp. */
export const protectedResource = () => ({
  resource: mcpUrl(),
  authorization_servers: [appUrl()],
  scopes_supported: ['stepzero'],
  bearer_methods_supported: ['header'],
  resource_name: 'Stepzero',
});

const signedIn = new AsyncLocalStorage<{ token: string }>();
/** The access token of the person behind the current MCP request. */
export const currentToken = () => signedIn.getStore()?.token;

/** 'valid', 'invalid', or throws when the check itself could not be made (API down). */
export type TokenCheck = (token: string) => Promise<'valid' | 'invalid'>;

const CACHE_MS = 60_000; // a revoked token keeps working at most this long on /mcp
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function requireSignIn(check: TokenCheck, now: () => number = Date.now) {
  const valid = new Map<string, number>(); // sha256(token) -> checked until
  return async (req: Request, res: Response, next: NextFunction) => {
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const deny = (error?: 'invalid_token') => {
      res.set('WWW-Authenticate', `Bearer resource_metadata="${resourceMetadataUrl()}"${error ? `, error="${error}"` : ''}`);
      res.status(401).json({ jsonrpc: '2.0', error: { code: -32001, message: error ? 'Your Stepzero sign-in expired or was revoked: connect again.' : 'Sign in to Stepzero first.' }, id: null });
    };
    if (!token) return deny();
    const key = sha(token);
    if ((valid.get(key) ?? 0) <= now()) {
      let answer: 'valid' | 'invalid';
      try {
        answer = await check(token);
      } catch {
        res.status(503).json({ jsonrpc: '2.0', error: { code: -32002, message: 'Stepzero is unavailable. Try again in a moment.' }, id: null });
        return;
      }
      if (answer === 'invalid') {
        valid.delete(key);
        return deny('invalid_token');
      }
      if (valid.size >= 10_000) valid.clear();
      valid.set(key, now() + CACHE_MS);
    }
    signedIn.run({ token }, () => next());
  };
}

/** Asks the API whether the token is a live session (GET /api/oauth/me). */
export function apiTokenCheck(apiBase: string): TokenCheck {
  return async (token) => {
    const res = await fetch(`${apiBase}/api/oauth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) return 'invalid';
    if (!res.ok) throw new Error(`Stepzero API ${res.status}`);
    return 'valid';
  };
}
