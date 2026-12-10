// Owned by platform. The public API (/api/v1), its keys (Settings) and its documentation (/api/docs).
import { Module } from '@nestjs/common';
import { PlanModule } from '../../plan/plan.module';
import { ApiKeyGuard } from './api-key.guard';
import { ApiKeys } from './api-keys.service';
import { ApiKeysController } from './api-keys.controller';
import { ApiDocsController } from './docs.controller';
import { RateLimiter, publicApiLimit } from './rate-limiter';
import { PublicApiController } from './v1.controller';

@Module({
  imports: [PlanModule], // ENGINE_PORT
  controllers: [PublicApiController, ApiKeysController, ApiDocsController],
  providers: [ApiKeys, ApiKeyGuard, { provide: RateLimiter, useFactory: () => new RateLimiter(publicApiLimit(), 60_000) }],
})
export class PublicApiModule {}
