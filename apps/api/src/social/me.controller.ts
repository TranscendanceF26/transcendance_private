// Owned by crew. GET /api/me: the signed-in user (the web's useCurrentUser() calls it).
// PATCH /api/me: the onboarding (plan) and Settings (crew) save the display name / language through it.
import { Body, Controller, Get, Patch } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../auth/current-user.decorator';
import { toCurrentUser } from '../auth/session.service';
import { updateProfileSchema } from '@stepzero/contracts';
import { parseBody } from '../auth/zod';
import { PrismaService } from '../platform/prisma.service';

@Controller('me')
export class MeController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  me(@CurrentUserParam() user: CurrentUser): CurrentUser {
    return user;
  }

  @Patch()
  async update(@CurrentUserParam() user: CurrentUser, @Body() body: unknown): Promise<CurrentUser> {
    const data = parseBody(updateProfileSchema, body);
    return toCurrentUser(await this.prisma.user.update({ where: { id: user.id }, data }));
  }
}