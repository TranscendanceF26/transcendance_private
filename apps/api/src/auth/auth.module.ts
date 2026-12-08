import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';

// Global so any pillar can write @UseGuards(AuthGuard) without importing this module.
@Global()
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])], // scoped to routes using ThrottlerGuard/@Throttle in this module
  controllers: [AuthController],
  providers: [AuthService, PasswordService, SessionService, AuthGuard, { provide: APP_GUARD, useExisting: AuthGuard }], // every route needs a session unless @Public()
  exports: [AuthGuard, SessionService],
})
export class AuthModule {}