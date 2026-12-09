// Owned by crew: accounts, friends, groups, feed, notifications.
import { Module } from '@nestjs/common';
import { MeController } from './me.controller';
import { AvatarController } from './settings/avatar.controller'
import { AvatarService } from './settings/avatar.service'

@Module({ controllers: [MeController, AvatarController], providers: [AvatarService] })
export class SocialModule {}
