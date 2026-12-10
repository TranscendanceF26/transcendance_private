// Owned by platform. GDPR: the export and the deletion (Settings, Your data) and the emails that confirm them.
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Mailer } from '../mailer';
import { GdprController } from './gdpr.controller';
import { Gdpr } from './gdpr.service';
import { PlatformUserData } from './platform-user-data';

@Module({
  imports: [DiscoveryModule],
  controllers: [GdprController],
  providers: [Gdpr, Mailer, PlatformUserData],
})
export class GdprModule {}
