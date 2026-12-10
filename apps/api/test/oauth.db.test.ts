// Owned by platform. The OAuth flow of the MCP connector against a real Postgres (migrated): `pnpm test:db`.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashToken, SessionService } from '../src/auth/session.service';
import { PlatformUserData } from '../src/platform/gdpr/platform-user-data';
import { authorizeInput } from '../src/platform/oauth/oauth.schemas';
import { OAuth, pkceChallenge } from '../src/platform/oauth/oauth.service';
import { PrismaService } from '../src/platform/prisma.service';

const db = new PrismaService();
const sessions = new SessionService(db);
const oauth = new OAuth(db, sessions);
const alex = randomUUID();
const redirect = 'https://claude.ai/api/mcp/auth_callback';
const verifier = 'v'.repeat(20) + randomUUID().replace(/-/g, '');
let clientId = '';

/** The OAuth error body a call fails with ({ error, error_description }), or 'no error'. */
const failure = (p: Promise<unknown>) => p.then(() => 'no error', (e: { getResponse(): unknown }) => e.getResponse());

const request = () => authorizeInput.parse({ response_type: 'code', client_id: clientId, redirect_uri: redirect, code_challenge: pkceChallenge(verifier), code_challenge_method: 'S256', state: 'xyz' });
const exchange = (code: string, over: Partial<{ redirect_uri: string; client_id: string; code_verifier: string }> = {}) =>
  oauth.exchangeCode({ code, redirect_uri: redirect, client_id: clientId, code_verifier: verifier, ...over });

beforeAll(async () => {
  await db.user.create({ data: { id: alex, email: `oauth-${alex}@stepzero.local`, displayName: 'Alex' } });
  clientId = (await oauth.register([redirect], 'Claude')).client_id;
});
afterAll(async () => {
  await db.oAuthClient.deleteMany({ where: { id: clientId } });
  await db.user.deleteMany({ where: { id: alex } });
  await db.$disconnect();
});

describe('OAuth', () => {
  it('registers a public client and only redirects to its own URIs', async () => {
    expect(clientId).toMatch(/^szc_/);
    expect(await oauth.client(clientId, redirect)).not.toBeNull();
    expect(await oauth.client(clientId, 'https://evil.example/cb')).toBeNull();
    expect(await oauth.knownClient('szc_nope')).toBe(false);
  });

  it('trades a code once, with the right verifier, for a token that signs the person in', async () => {
    const code = await oauth.issueCode(alex, request());
    expect(await failure(exchange(code, { code_verifier: 'w'.repeat(43) }))).toMatchObject({ error: 'invalid_grant' });
    // the failed attempt used the code up
    expect(await failure(exchange(code))).toMatchObject({ error: 'invalid_grant' });

    const good = await oauth.issueCode(alex, request());
    expect(await failure(exchange(good, { redirect_uri: 'https://claude.ai/other' }))).toMatchObject({ error: 'invalid_grant' });
    const again = await oauth.issueCode(alex, request());
    const t = await exchange(again);
    expect(t).toMatchObject({ token_type: 'Bearer', scope: 'stepzero' });
    expect(t.expires_in).toBeGreaterThan(29 * 86_400);
    expect(await sessions.validate(t.access_token)).toMatchObject({ id: alex });
    expect(await failure(exchange(again))).toMatchObject({ error: 'invalid_grant' });
    expect(JSON.stringify(await db.oAuthGrant.findMany({ where: { userId: alex } }))).not.toContain(t.refresh_token);
  });

  it('refuses an expired code', async () => {
    const code = await oauth.issueCode(alex, request(), new Date(Date.now() - 11 * 60_000));
    expect(await failure(exchange(code))).toMatchObject({ error: 'invalid_grant', error_description: 'The code expired: sign in again.' });
  });

  it('rotates the refresh token and the access token', async () => {
    const first = await exchange(await oauth.issueCode(alex, request()));
    const second = await oauth.refresh({ refresh_token: first.refresh_token, client_id: clientId });
    expect(second.access_token).not.toBe(first.access_token);
    expect(await sessions.validate(first.access_token)).toBeNull();
    expect(await sessions.validate(second.access_token)).toMatchObject({ id: alex });
    expect(await failure(oauth.refresh({ refresh_token: first.refresh_token, client_id: clientId }))).toMatchObject({ error: 'invalid_grant' });
  });

  it('stops refreshing once the session was revoked (log out everywhere, new password)', async () => {
    const t = await exchange(await oauth.issueCode(alex, request()));
    await sessions.revoke(t.access_token);
    expect(await failure(oauth.refresh({ refresh_token: t.refresh_token, client_id: clientId }))).toMatchObject({ error: 'invalid_grant' });
  });

  it('disconnects an app from Settings: grant and token gone', async () => {
    const t = await exchange(await oauth.issueCode(alex, request()));
    const grant = await db.oAuthGrant.findFirstOrThrow({ where: { sessionHash: hashToken(t.access_token) } });
    expect((await oauth.connections(alex)).map((c) => c.client.name)).toContain('Claude');
    expect(await oauth.disconnect(alex, grant.id)).toBe(1);
    expect(await sessions.validate(t.access_token)).toBeNull();
    expect(await oauth.disconnect(alex, grant.id)).toBe(0);
  });

  it('is part of the GDPR export and deletion', async () => {
    await exchange(await oauth.issueCode(alex, request()));
    const platform = new PlatformUserData(db);
    expect(await platform.exportUserData(alex)).toMatchObject({ connectedApps: expect.arrayContaining([expect.objectContaining({ app: 'Claude' })]) });
    await platform.deleteUserData(alex);
    expect(await db.oAuthGrant.count({ where: { userId: alex } })).toBe(0);
    expect(await db.oAuthCode.count({ where: { userId: alex } })).toBe(0);
  });
});
