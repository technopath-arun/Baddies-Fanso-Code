import { forwardRef, Module } from '@nestjs/common';
import { MongoDBModule } from 'src/kernel';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { CommentModule } from '../comment/comment.module';
import { FeedModule } from '../feed/feed.module';
import { PerformerAssetsModule } from '../performer-assets/performer-assets.module';
import { PerformerModule } from '../performer/performer.module';
import { SocketModule } from '../socket/socket.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { UserModule } from '../user/user.module';
import { NotificationSearchController } from './controllers';
import { NotificationController } from './controllers/notification.controller';
import {
  NotificationListener,
  SubscriptionNotificationListener,
  TipNotificationListener,
  CommentNotificationListener,
  LikeFeedNotificationListener,
  CommentReplyNotificationListener,
  LikeVideoNotificationListener,
  PurchaseContentNotificationListener,
  FollowNotificationListener
} from './listeners';
// import { NewFeedNotificationListener } from './listeners/new-feed-to-subscribers.listener';
import { NotificationService, NotificationSearchService } from './services';
import { MailerModule } from '../mailer/mailer.module';
import { NotificationSchema, Notification } from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Notification.name,
        schema: NotificationSchema
      }
    ]),
    AuthModule,
    MongoDBModule,
    SocketModule,
    forwardRef(() => UserModule),
    forwardRef(() => SubscriptionModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => PerformerAssetsModule),
    forwardRef(() => FeedModule),
    forwardRef(() => CommentModule),
    forwardRef(() => MailerModule)
  ],
  providers: [
    NotificationService,
    NotificationSearchService,
    NotificationListener,
    SubscriptionNotificationListener,
    TipNotificationListener,
    FollowNotificationListener,
    CommentNotificationListener,
    LikeFeedNotificationListener,
    LikeVideoNotificationListener,
    CommentReplyNotificationListener,
    PurchaseContentNotificationListener
  ],
  controllers: [NotificationSearchController, NotificationController],
  exports: [NotificationService]
})
export class NotifcationModule {}
