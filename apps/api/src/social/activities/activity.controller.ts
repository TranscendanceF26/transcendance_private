// Owned by crew. Cheers and nudges, the Today board and week ranking, the sharing switch, and a dev-only event generator.
import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { parseBody } from '../../auth/zod';
import { ActivityService } from './activity.service';
import { BoardService } from './board.service';
import { sampleEvents } from './dev-activity.sample';
import { sharingSchema } from '../groups/groups.schemas';

@Controller()
export class ActivityController {
  constructor(private readonly activity: ActivityService, private readonly board: BoardService, private readonly events: EventEmitter2) {}

  // activity ids are the event ids chosen by plan: any non-empty string, so no ParseUUIDPipe here
  @Put('activity/:id/cheer') @HttpCode(204)
  cheer(@CurrentUserParam() me: CurrentUser, @Param('id') id: string) { return this.activity.cheer(me.id, id.slice(0, 100)); }
  @Delete('activity/:id/cheer') @HttpCode(204)
  uncheer(@CurrentUserParam() me: CurrentUser, @Param('id') id: string) { return this.activity.uncheer(me.id, id.slice(0, 100)); }

  @Get('groups/:id/board')
  getBoard(@CurrentUserParam() me: CurrentUser, @Param('id', new ParseUUIDPipe()) id: string) { return this.board.board(me.id, id); }

  @Get('me/sharing') getSharing(@CurrentUserParam() me: CurrentUser) { return this.activity.getSharing(me.id); }
  @Put('me/sharing') setSharing(@CurrentUserParam() me: CurrentUser, @Body() body: unknown) { return this.activity.setSharing(me.id, parseBody(sharingSchema, body).shareMisses); }

  /** DEV_ACTIVITY=true only: publishes a few fake 'activity.created' events for you, like plan will. */
  @Post('dev/activity') @HttpCode(204)
  devActivity(@CurrentUserParam() me: CurrentUser): void {
    if (process.env.DEV_ACTIVITY !== 'true') throw new NotFoundException();
    for (const e of sampleEvents(me.id)) this.events.emit('activity.created', e);
  }
}
