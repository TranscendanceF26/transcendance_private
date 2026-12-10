// Owned by platform. Each pillar registers its module here (one line, marked with the pillar).
import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PlatformModule } from './platform/platform.module';
import { PublicApiModule } from './platform/public-api/public-api.module';
import { GdprModule } from './platform/gdpr/gdpr.module';
import { OAuthModule } from './platform/oauth/oauth.module';
import { AuthModule } from './auth/auth.module'; // crew
import { SocialModule } from './social/social.module'; // crew
import { PlanModule } from './plan/plan.module'; // plan

@Module({
  imports: [EventEmitterModule.forRoot(), PlatformModule, AuthModule, SocialModule, PlanModule, PublicApiModule, GdprModule, OAuthModule],
})
export class AppModule {}
