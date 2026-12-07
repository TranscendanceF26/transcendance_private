// Owned by crew. DEV ONLY: every request is the seeded dev user (DEV_USER_ID) when DEV_AUTH=true.
// Crew replaces this with the real session guard (backlog: Accounts).
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { CurrentUser } from '@stepzero/contracts';
import { PrismaService } from '../platform/prisma.service';
import { IS_PUBLIC } from './public.decorator';

@Injectable()
export class DevAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    if (process.env.DEV_AUTH !== 'true' || !process.env.DEV_USER_ID) throw new UnauthorizedException();
    const u = await this.prisma.user.findUnique({ where: { id: process.env.DEV_USER_ID } });
    if (!u) throw new UnauthorizedException('Dev user not seeded: run pnpm --filter @stepzero/api db:seed');
    const user: CurrentUser = { id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl, locale: u.locale as CurrentUser['locale'] };
    ctx.switchToHttp().getRequest<{ user: CurrentUser }>().user = user;
    return true;
  }
}
