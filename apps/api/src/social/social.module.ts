// Owned by crew: accounts, friends, groups, feed, notifications.
import { Module } from '@nestjs/common';
import { MeController } from './me.controller';
import { AvatarController } from './settings/avatar.controller'
import { AvatarService } from './settings/avatar.service'
import { FriendsController } from './friends/friends.controller';
import { FriendsService } from './friends/friends.service';
import { PresenceService } from './friends/presence.service';

@Module({ controllers: [MeController, AvatarController, FriendsController], providers: [AvatarService, FriendsService, PresenceService] })
export class SocialModule {}
