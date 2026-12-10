// Owned by platform. The OAuth 2.1 authorization server behind the MCP connector: clients (dynamic registration),
// one-time codes with PKCE, and grants. The access token is a crew session (SessionService), so the API's session guard
// accepts it unchanged and "log out everywhere" or a password change also disconnects the app.
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { hashToken, SessionService } from '../../auth/session.service';
import { PrismaService } from '../prisma.service';
import type { AuthorizeInput } from './oauth.schemas';

export const CODE_MINUTES = 10;
export const SCOPE = 'stepzero';

const random = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
/** RFC 7636 S256: BASE64URL(SHA256(code_verifier)). */
export const pkceChallenge = (verifier: string) => createHash('sha256').update(verifier).digest('base64url');

/** An OAuth error answer: { error, error_description } with 400 (401 for a client we don't know). */
export const oauthError = (error: string, description: string) =>
  error === 'invalid_client' ? new UnauthorizedException({ error, error_description: description }) : new BadRequestException({ error, error_description: description });

export interface Tokens {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}

@Injectable()
export class OAuth {
  constructor(private readonly db: PrismaService, private readonly sessions: SessionService) {}

  async register(redirectUris: string[], name: string | undefined) {
    const client = await this.db.oAuthClient.create({ data: { id: `szc_${random(16)}`, name: name ?? 'An app', redirectUris } });
    return {
      client_id: client.id,
      client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
      client_name: client.name,
      redirect_uris: client.redirectUris,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    };
  }

  async knownClient(clientId: string): Promise<boolean> {
    return (await this.db.oAuthClient.count({ where: { id: clientId } })) > 0;
  }

  /** The client, if the redirect URI is exactly one it registered; null otherwise (never redirect there). */
  async client(clientId: string, redirectUri: string) {
    const c = await this.db.oAuthClient.findUnique({ where: { id: clientId } });
    return c && c.redirectUris.includes(redirectUri) ? c : null;
  }

  async issueCode(userId: string, req: AuthorizeInput, now = new Date()): Promise<string> {
    const code = random();
    await this.db.oAuthCode.create({
      data: { codeHash: sha256(code), clientId: req.client_id, userId, redirectUri: req.redirect_uri, codeChallenge: req.code_challenge, expiresAt: new Date(now.getTime() + CODE_MINUTES * 60_000) },
    });
    return code;
  }

  async exchangeCode(i: { code: string; redirect_uri: string; client_id: string; code_verifier: string }, now = new Date()): Promise<Tokens> {
    const codeHash = sha256(i.code);
    const c = await this.db.oAuthCode.findUnique({ where: { codeHash } });
    // Deleted before anything else: a code works once, even when two requests race with it.
    const used = await this.db.oAuthCode.deleteMany({ where: { codeHash } });
    if (!c || used.count === 0) throw oauthError('invalid_grant', 'Unknown or already used code.');
    if (c.expiresAt <= now) throw oauthError('invalid_grant', 'The code expired: sign in again.');
    if (c.clientId !== i.client_id || c.redirectUri !== i.redirect_uri) throw oauthError('invalid_grant', 'The code was issued to another client or redirect URI.');
    if (pkceChallenge(i.code_verifier) !== c.codeChallenge) throw oauthError('invalid_grant', 'code_verifier does not match the code_challenge.');
    if (!(await this.db.user.findUnique({ where: { id: c.userId }, select: { id: true } }))) throw oauthError('invalid_grant', 'This account no longer exists.');
    const session = await this.sessions.create(c.userId), refresh = random();
    await this.db.oAuthGrant.create({
      data: { clientId: c.clientId, userId: c.userId, refreshHash: sha256(refresh), sessionHash: hashToken(session.token), sessionExpiresAt: session.expiresAt },
    });
    return this.tokens(session, refresh, now);
  }

  async refresh(i: { refresh_token: string; client_id: string }, now = new Date()): Promise<Tokens> {
    const g = await this.db.oAuthGrant.findUnique({ where: { refreshHash: sha256(i.refresh_token) } });
    if (!g || g.clientId !== i.client_id) throw oauthError('invalid_grant', 'Unknown refresh token.');
    // Its session gone before its end means it was revoked (log out everywhere, new password): the app must sign in again.
    const live = await this.db.session.count({ where: { tokenHash: g.sessionHash } });
    if (!live && g.sessionExpiresAt > now) {
      await this.db.oAuthGrant.deleteMany({ where: { id: g.id } });
      throw oauthError('invalid_grant', 'The connection was revoked: sign in again.');
    }
    const session = await this.sessions.create(g.userId), refresh = random();
    // Rotates only if nobody used this refresh token in the meantime; the loser's new session is dropped.
    const r = await this.db.oAuthGrant.updateMany({
      where: { id: g.id, refreshHash: g.refreshHash },
      data: { refreshHash: sha256(refresh), sessionHash: hashToken(session.token), sessionExpiresAt: session.expiresAt, refreshedAt: now },
    });
    if (r.count === 0) {
      await this.sessions.revoke(session.token);
      throw oauthError('invalid_grant', 'This refresh token was already used.');
    }
    await this.db.session.deleteMany({ where: { tokenHash: g.sessionHash } });
    return this.tokens(session, refresh, now);
  }

  /** Settings, Connected apps. */
  connections(userId: string) {
    return this.db.oAuthGrant.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true, refreshedAt: true, client: { select: { name: true } } },
    });
  }

  /** Disconnects one app (or all of a user's apps): the grant and the session it holds. */
  async disconnect(userId: string, id?: string): Promise<number> {
    const grants = await this.db.oAuthGrant.findMany({ where: { userId, ...(id ? { id } : {}) }, select: { id: true, sessionHash: true } });
    await this.db.session.deleteMany({ where: { tokenHash: { in: grants.map((g) => g.sessionHash) } } });
    await this.db.oAuthGrant.deleteMany({ where: { id: { in: grants.map((g) => g.id) } } });
    return grants.length;
  }

  private tokens(session: { token: string; expiresAt: Date }, refresh: string, now: Date): Tokens {
    return { access_token: session.token, token_type: 'Bearer', expires_in: Math.floor((session.expiresAt.getTime() - now.getTime()) / 1000), refresh_token: refresh, scope: SCOPE };
  }
}
