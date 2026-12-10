// Owned by platform. OAuth 2.1 endpoints for the MCP connector, all public (the consent checks the session itself):
//   GET  /api/oauth/metadata    RFC 8414, served by nginx at /.well-known/oauth-authorization-server
//   POST /api/oauth/register    RFC 7591 dynamic client registration
//   GET  /api/oauth/authorize   sign in, then the consent page;  POST: the person's decision
//   POST /api/oauth/token       authorization_code (PKCE S256) and refresh_token
//   GET  /api/oauth/me          the MCP server checks an access token here
import { Body, Controller, ForbiddenException, Get, Header, HttpCode, HttpException, HttpStatus, Post, Query, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { readCookie } from '../../auth/cookies';
import { Public } from '../../auth/public.decorator';
import { SESSION_COOKIE, SessionService } from '../../auth/session.service';
import { RateLimiter } from '../public-api/rate-limiter';
import { OAuth, oauthError, SCOPE, type Tokens } from './oauth.service';
import { authorizeInput, registerInput, tokenInput } from './oauth.schemas';
import { consentPage, errorPage, signInPage } from './pages';

export const appUrl = () => (process.env.APP_URL ?? 'https://localhost:8443').replace(/\/+$/, '');

/** The first problem of a failed parse, as an OAuth error_description. */
function parsed<S extends z.ZodType>(schema: S, input: unknown, error = 'invalid_request'): z.output<S> {
  const r = schema.safeParse(input);
  if (r.success) return r.data as z.output<S>;
  const i = r.error.issues[0];
  throw oauthError(error, i ? `${i.path.map(String).join('.') || 'request'}: ${i.message}` : 'Invalid request.');
}

function html(res: Response, status: number, body: string) {
  res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "frame-ancestors 'none'" }).send(body);
}

function back(res: Response, redirectUri: string, params: Record<string, string | undefined>) {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v);
  res.redirect(302, u.toString());
}

@Public()
@Controller('oauth')
export class OAuthController {
  private readonly limits = new RateLimiter(30, 60_000); // per address, for register, the decision and token

  constructor(private readonly oauth: OAuth, private readonly sessions: SessionService) {}

  private limit(req: Request, what: string) {
    const r = this.limits.hit(`${what}:${req.ip ?? 'unknown'}`);
    if (!r.allowed) throw new HttpException({ error: 'slow_down', error_description: `Too many requests: try again in ${r.resetS} s.` }, HttpStatus.TOO_MANY_REQUESTS);
  }

  private signedIn(req: Request): Promise<CurrentUser | null> {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    return token ? this.sessions.validate(token) : Promise.resolve(null);
  }

  @Get('metadata')
  metadata() {
    const base = appUrl();
    return {
      issuer: base,
      authorization_endpoint: `${base}/api/oauth/authorize`,
      token_endpoint: `${base}/api/oauth/token`,
      registration_endpoint: `${base}/api/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: [SCOPE],
    };
  }

  @Post('register')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  register(@Req() req: Request, @Body() body: unknown) {
    this.limit(req, 'register');
    const i = parsed(registerInput, body, 'invalid_client_metadata');
    return this.oauth.register(i.redirect_uris, i.client_name);
  }

  @Get('authorize')
  async authorize(@Req() req: Request, @Res() res: Response, @Query() query: unknown) {
    await this.authorizeStep(req, res, query, undefined);
  }

  @Post('authorize')
  async decide(@Req() req: Request, @Res() res: Response, @Body() body: unknown) {
    this.limit(req, 'authorize');
    // The decision must come from our own consent page: the session cookie is SameSite=Lax, and the origin is checked.
    const origin = req.headers.origin;
    if (origin && origin !== new URL(appUrl()).origin) throw new ForbiddenException('Cross-site request refused.');
    const decision = (body as { decision?: unknown } | undefined)?.decision;
    await this.authorizeStep(req, res, body, decision === 'allow' ? 'allow' : 'deny');
  }

  private async authorizeStep(req: Request, res: Response, input: unknown, decision: 'allow' | 'deny' | undefined) {
    const raw = (input ?? {}) as Record<string, unknown>;
    const clientId = typeof raw.client_id === 'string' ? raw.client_id : '', redirectUri = typeof raw.redirect_uri === 'string' ? raw.redirect_uri : '';
    const client = clientId && redirectUri ? await this.oauth.client(clientId, redirectUri) : null;
    if (!client) return html(res, 400, errorPage('This app is not registered with Stepzero, or it asked to come back to an address it did not register.'));
    const state = typeof raw.state === 'string' ? raw.state : undefined;
    const r = authorizeInput.safeParse(raw);
    if (!r.success) return back(res, redirectUri, { error: 'invalid_request', error_description: r.error.issues[0]?.message, state });

    const user = await this.signedIn(req);
    if (!user) return html(res, 200, signInPage(client.name));
    if (decision === undefined) return html(res, 200, consentPage(client.name, user.displayName, new URL(redirectUri).host, r.data));
    if (decision === 'deny') return back(res, redirectUri, { error: 'access_denied', error_description: 'The person refused.', state });
    const code = await this.oauth.issueCode(user.id, r.data);
    return back(res, redirectUri, { code, state, iss: appUrl() });
  }

  @Post('token')
  @HttpCode(200)
  async token(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: unknown): Promise<Tokens> {
    this.limit(req, 'token');
    res.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const grant = (body as { grant_type?: unknown } | undefined)?.grant_type;
    if (grant !== 'authorization_code' && grant !== 'refresh_token') throw oauthError('unsupported_grant_type', 'Use authorization_code or refresh_token.');
    const i = parsed(tokenInput, body);
    if (!(await this.oauth.knownClient(i.client_id))) throw oauthError('invalid_client', 'Unknown client_id.');
    return i.grant_type === 'authorization_code' ? this.oauth.exchangeCode(i) : this.oauth.refresh(i);
  }

  @Get('me')
  async me(@Req() req: Request): Promise<CurrentUser> {
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const user = token ? await this.sessions.validate(token) : null;
    if (!user) throw new UnauthorizedException({ error: 'invalid_token', error_description: 'Unknown, expired or revoked token.' });
    return user;
  }
}
