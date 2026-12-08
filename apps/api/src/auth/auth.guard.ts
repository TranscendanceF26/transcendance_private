import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { CurrentUser } from '@stepzero/contracts';
import { readCookie } from './cookies';
import { IS_PUBLIC } from './public.decorator';
import { SESSION_COOKIE, SessionService } from './session.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly sessions: SessionService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<{ headers: { cookie?: string }; user?: CurrentUser }>();
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    const user = token ? await this.sessions.validate(token) : null;
    if (!user) throw new UnauthorizedException();
    req.user = user;
    return true;
  }
}
