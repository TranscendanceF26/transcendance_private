// Owned by crew: accounts, friends, groups, feed, notifications.
import { Module } from '@nestjs/common';
import { MeController } from './me.controller';
import { AvatarController } from './settings/avatar.controller'
import { AvatarService } from './settings/avatar.service'
import { FriendsController } from './friends/friends.controller';
import { FriendsService } from './friends/friends.service';
import { PresenceService } from './friends/presence.service';
import { GroupsController } from './groups/groups.controller';
import { GroupsService } from './groups/groups.service';
import { PostsService } from './groups/posts.service';
import { PostPhotoStore } from './groups/post-photo.store';

@Module({ controllers: [MeController, AvatarController, FriendsController, GroupsController], providers: [AvatarService, FriendsService, PresenceService, GroupsService, PostsService, PostPhotoStore] })
export class SocialModule {}