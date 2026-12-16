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
import { PlanModule } from '../plan/plan.module';
import { NotificationsService } from './notifications/notifications.service';
import { NotificationsListener } from './notifications/notifications.listener';
import { RankingNotifier } from './notifications/ranking.notifier';
import { PushSender } from './notifications/push.sender';
import { NotificationsController } from './notifications/notifications.controller';
import { RealtimeHub } from './realtime/realtime.hub';
import { RealtimeGateway } from './realtime/realtime.gateway';
import { RealtimeListener } from './realtime/realtime.listener';

@Module({
    imports: [PlanModule],
    controllers: [MeController, AvatarController, FriendsController, GroupsController,
      ActivityController, NotificationsController
    ],
    providers: [
    AvatarService, FriendsService, PresenceService, GroupsService, PostsService, PostPhotoStore,
    FeedService, ActivityService, ActivityListener, BoardService,
    NotificationsService, NotificationsListener, RankingNotifier, PushSender,
    RealtimeHub, RealtimeGateway, RealtimeListener,
  ] })
export class SocialModule {}