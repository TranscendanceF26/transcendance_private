// Owned by platform. /mcp's sign-in: the 401 that starts OAuth in Claude, the token check, its cache, and the token
// reaching the API calls of the tools.
import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { currentToken, protectedResource, requireSignIn, resourceMetadataUrl, type TokenCheck } from './auth.js';

function call(mw: ReturnType<typeof requireSignIn>, authorization?: string) {
  const req = { headers: authorization ? { authorization } : {} } as Request;
  const res = {
    statusCode: 200, headers: {} as Record<string, string>, body: undefined as unknown,
    set(k: string, v: string) { this.headers[k] = v; return this; },
    status(c: number) { this.statusCode = c; return this; },
    json(b: unknown) { this.body = b; return this; },
  };
  let tokenSeen: string | undefined, nextCalled = false;
  const next = (() => { nextCalled = true; tokenSeen = currentToken(); }) as NextFunction;
  return mw(req, res as unknown as Response, next).then(() => ({ res, nextCalled, tokenSeen }));
}

describe('requireSignIn', () => {
  it('answers 401 pointing to the resource metadata when there is no token', async () => {
    const check = vi.fn<TokenCheck>();
    const { res, nextCalled } = await call(requireSignIn(check));
    expect(res.statusCode).toBe(401);
    expect(res.headers['WWW-Authenticate']).toBe(`Bearer resource_metadata="${resourceMetadataUrl()}"`);
    expect(nextCalled).toBe(false);
    expect(check).not.toHaveBeenCalled();
  });

  it('answers 401 invalid_token for a token the API refuses', async () => {
    const { res, nextCalled } = await call(requireSignIn(async () => 'invalid'), 'Bearer revoked');
    expect(res.statusCode).toBe(401);
    expect(res.headers['WWW-Authenticate']).toContain('error="invalid_token"');
    expect(nextCalled).toBe(false);
  });

  it('lets a valid token through, and the tools see it', async () => {
    const { res, nextCalled, tokenSeen } = await call(requireSignIn(async () => 'valid'), 'Bearer good-token');
    expect(res.statusCode).toBe(200);
    expect(nextCalled).toBe(true);
    expect(tokenSeen).toBe('good-token');
    expect(currentToken()).toBeUndefined(); // only inside the request
  });

  it('checks a token with the API once a minute, not on every call', async () => {
    let t = 0;
    const check = vi.fn<TokenCheck>(async () => 'valid');
    const mw = requireSignIn(check, () => t);
    await call(mw, 'Bearer a');
    await call(mw, 'Bearer a');
    expect(check).toHaveBeenCalledTimes(1);
    t += 60_001;
    await call(mw, 'Bearer a');
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('answers 503, not 401, when the API cannot be reached (no needless sign-in)', async () => {
    const { res, nextCalled } = await call(requireSignIn(async () => { throw new Error('ECONNREFUSED'); }), 'Bearer a');
    expect(res.statusCode).toBe(503);
    expect(nextCalled).toBe(false);
  });
});

describe('protectedResource', () => {
  it('names the MCP URL and Stepzero as its authorization server', () => {
    expect(protectedResource()).toMatchObject({ resource: 'https://localhost:8443/mcp', authorization_servers: ['https://localhost:8443'] });
  });
});
