// Owned by platform. Settings, API keys: the signed-in user lists, creates and revokes their own public API keys.
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { createApiKeyInput, type CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { parseInput } from '../validate';
import { ApiKeys } from './api-keys.service';

@Controller('platform/api-keys')
export class ApiKeysController {
  constructor(private readonly keys: ApiKeys) {}

  @Get()
  list(@CurrentUserParam() u: CurrentUser) {
    return this.keys.list(u.id);
  }

  /** The answer is the only time the key itself is shown. */
  @Post()
  create(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    return this.keys.create(u.id, parseInput(createApiKeyInput, body).name);
  }

  @Delete(':id')
  @HttpCode(204)
  async revoke(@CurrentUserParam() u: CurrentUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.keys.revoke(u.id, id);
  }
}
