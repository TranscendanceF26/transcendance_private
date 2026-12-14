// Owned by crew. The bell: list, mark as read, preferences. Web push: public key, subscribe, unsubscribe.
import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { parseBody } from '../../auth/zod';
import { NotificationsService } from './notifications.service';
import { listQuerySchema, prefsSchema, subscribeSchema, unsubscribeSchema } from './notifications.schemas';
import { PushSender } from './push.sender';

@Controller()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService, private readonly push: PushSender) {}

  @Get('notifications') list(@CurrentUserParam() me: CurrentUser, @Query() q: unknown) { return this.notifications.list(me.id, parseBody(listQuerySchema, q).limit); }
  @Post('notifications/read-all') @HttpCode(204) readAll(@CurrentUserParam() me: CurrentUser) { return this.notifications.markAllRead(me.id); }
  @Post('notifications/:id/read') @HttpCode(204) read(@CurrentUserParam() me: CurrentUser, @Param('id', new ParseUUIDPipe()) id: string) { return this.notifications.markRead(me.id, id); }

  @Get('notifications/prefs') prefs(@CurrentUserParam() me: CurrentUser) { return this.notifications.getPrefs(me.id); }
  @Put('notifications/prefs') setPrefs(@CurrentUserParam() me: CurrentUser, @Body() body: unknown) { return this.notifications.setPrefs(me.id, parseBody(prefsSchema, body)); }

  /** 404 when the server has no VAPID keys: the web then hides the "phone notifications" switch. */
  @Get('push/key') key() {
    if (!this.push.publicKey) throw new NotFoundException();
    return { publicKey: this.push.publicKey };
  }
  @Post('push/subscribe') @HttpCode(204) subscribe(@CurrentUserParam() me: CurrentUser, @Body() body: unknown) { return this.notifications.subscribe(me.id, parseBody(subscribeSchema, body)); }
  @Delete('push/subscribe') @HttpCode(204) unsubscribe(@CurrentUserParam() me: CurrentUser, @Body() body: unknown) { return this.notifications.unsubscribe(me.id, parseBody(unsubscribeSchema, body).endpoint); }
}
