// Owned by platform. The OAuth 2.1 authorization server for the MCP connector, and Settings, Connected apps.
import { Module } from '@nestjs/common';
import { ConnectionsController } from './connections.controller';
import { OAuthController } from './oauth.controller';
import { OAuth } from './oauth.service';

@Module({
  controllers: [OAuthController, ConnectionsController],
  providers: [OAuth],
  exports: [OAuth],
})
export class OAuthModule {}
