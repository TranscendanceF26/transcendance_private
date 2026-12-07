// Owned by platform. Each pillar registers its module here (one line, marked with the pillar).
import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PlatformModule } from './platform/platform.module';
import { AuthModule } from './auth/auth.module'; // crew
import { SocialModule } from './social/social.module'; // crew
import { PlanModule } from './plan/plan.module'; // plan

@Module({
  imports: [EventEmitterModule.forRoot(), PlatformModule, AuthModule, SocialModule, PlanModule],
})
export class AppModule {}
