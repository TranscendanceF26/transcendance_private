// Owned by crew. Friends and presence. Everything needs a session (global AuthGuard).
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { parseBody } from '../../auth/zod';
import { searchSchema, sendRequestSchema } from '@stepzero/contracts';
import { FriendsService } from './friends.service';
import { PresenceService } from './presence.service';

@Controller()
export class FriendsController {
  constructor(private readonly friends: FriendsService, private readonly presence: PresenceService) {}

  @Get('friends') list(@CurrentUserParam() me: CurrentUser) { return this.friends.list(me.id); }

  @Get('friends/search')
  search(@CurrentUserParam() me: CurrentUser, @Query() query: unknown) {
    return this.friends.search(me.id, parseBody(searchSchema, query).q);
  }

  @Post('friends/requests')
  sendRequest(@CurrentUserParam() me: CurrentUser, @Body() body: unknown) {
    return this.friends.sendRequest(me.id, parseBody(sendRequestSchema, body));
  }

  @Post('friends/requests/:id/accept') @HttpCode(204)
  accept(@CurrentUserParam() me: CurrentUser, @Param('id', ParseUUIDPipe) id: string) { return this.friends.accept(me.id, id); }

  @Post('friends/requests/:id/decline') @HttpCode(204)
  decline(@CurrentUserParam() me: CurrentUser, @Param('id', ParseUUIDPipe) id: string) { return this.friends.decline(me.id, id); }

  @Delete('friends/requests/:id') @HttpCode(204)
  cancel(@CurrentUserParam() me: CurrentUser, @Param('id', ParseUUIDPipe) id: string) { return this.friends.cancel(me.id, id); }

  @Delete('friends/:userId') @HttpCode(204)
  remove(@CurrentUserParam() me: CurrentUser, @Param('userId', ParseUUIDPipe) userId: string) { return this.friends.remove(me.id, userId); }

  @Post('presence') @HttpCode(204)
  heartbeat(@CurrentUserParam() me: CurrentUser) { return this.presence.touch(me.id); }
}
