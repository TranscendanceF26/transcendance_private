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
import { ActivityController } from './activities/activity.controller';
import { FeedService } from './activities/feed.service';
import { ActivityService } from './activities/activity.service';
import { ActivityListener } from './activities/activity.listener';
import { BoardService } from './activities/board.service';
import { FakeAdherence, NoAdherence, ADHERENCE_PORT } from './activities/adherence.port';

@Module({
    controllers: [MeController, AvatarController, FriendsController, GroupsController, ActivityController],
    providers: [
    AvatarService, FriendsService, PresenceService, GroupsService, PostsService, PostPhotoStore,
    FeedService, ActivityService, ActivityListener, BoardService,
    // TODO adapt adherence ; until then nothing, or sample data with DEV_ADHERENCE=true
    { provide: ADHERENCE_PORT, useFactory: () => (process.env.DEV_ADHERENCE === 'true' ? new FakeAdherence() : new NoAdherence()) },
  ] })
export class SocialModule {}