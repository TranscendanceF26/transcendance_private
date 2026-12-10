// Owned by platform. Settings, Connected apps: the apps (Claude) a user connected with OAuth, and disconnecting one.
import { Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { OAuth } from './oauth.service';

@Controller('platform/connections')
export class ConnectionsController {
  constructor(private readonly oauth: OAuth) {}

  @Get()
  async list(@CurrentUserParam() u: CurrentUser) {
    return (await this.oauth.connections(u.id)).map((g) => ({ id: g.id, app: g.client.name, connectedAt: g.createdAt, refreshedAt: g.refreshedAt }));
  }

  @Delete(':id')
  @HttpCode(204)
  async disconnect(@CurrentUserParam() u: CurrentUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    if ((await this.oauth.disconnect(u.id, id)) === 0) throw new NotFoundException('No such connection.');
  }
}
