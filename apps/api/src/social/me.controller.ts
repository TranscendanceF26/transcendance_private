// Owned by crew. GET /api/me: the signed-in user (the web's useCurrentUser() calls it).
import { Controller, Get } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../auth/current-user.decorator';

@Controller('me')
export class MeController {
  @Get()
  me(@CurrentUserParam() user: CurrentUser): CurrentUser {
    return user;
  }
}
