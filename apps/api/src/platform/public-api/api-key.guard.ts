// Owned by platform. Guards /api/v1: a valid API key, then the rate limit. Sets req.user, so handlers read the key's
// owner with @CurrentUserParam() like everywhere else.
import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import type { Request, Response } from 'express';
import { ApiKeys } from './api-keys.service';
import { RateLimiter } from './rate-limiter';

export type ApiRequest = Request & { user?: CurrentUser; apiKeyId?: string };

/** The key from "Authorization: Bearer <key>" or "X-API-Key: <key>". */
export function readApiKey(headers: Request['headers']): string | null {
  const x = headers['x-api-key'];
  if (typeof x === 'string' && x.trim()) return x.trim();
  return /^Bearer\s+(\S+)$/i.exec(headers.authorization ?? '')?.[1] ?? null;
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly keys: ApiKeys, private readonly limiter: RateLimiter) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<ApiRequest>();
    const res = ctx.switchToHttp().getResponse<Response>();
    const key = readApiKey(req.headers);
    const found = key ? await this.keys.verify(key) : null;

    // A key's calls count against the key; calls without a valid key count against the caller's address.
    const r = this.limiter.hit(found ? `key:${found.keyId}` : `ip:${req.ip ?? 'unknown'}`);
    res.setHeader('RateLimit-Limit', String(r.limit));
    res.setHeader('RateLimit-Remaining', String(r.remaining));
    res.setHeader('RateLimit-Reset', String(r.resetS));
    if (!r.allowed) {
      res.setHeader('Retry-After', String(r.resetS));
      throw new HttpException({ statusCode: 429, message: `Too many requests: ${r.limit} a minute. Try again in ${r.resetS} s.` }, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (!found) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="stepzero"');
      throw new UnauthorizedException(key ? 'This API key is not valid: it was revoked or mistyped.' : 'An API key is required: send "Authorization: Bearer <key>". Create one in Settings.');
    }
    req.user = found.user;
    req.apiKeyId = found.keyId;
    return true;
  }
}
