import { Module, forwardRef } from '@nestjs/common';
import { SubscriptionModule } from 'src/modules/subscription/subscription.module';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { FeedFileService, FeedService } from './services';
import {
  AdminFeedController, PerformerFeedController, UserFeedController
} from './controllers';
import {
  ReactionFeedListener, CommentFeedListener, PollFeedListener,
  UpdatePerformerFeedListener
} from './listeners';
import { FileModule } from '../file/file.module';
import { PerformerModule } from '../performer/performer.module';
import { ReactionModule } from '../reaction/reaction.module';
import { TokenTransactionModule } from '../token-transaction/token-transaction.module';
import { FollowModule } from '../follow/follow.module';
import { ScheduledFeedAgendaJob, ScheduledStreamNofificationAgendaJob } from './jobs';
import { MailerModule } from '../mailer/mailer.module';
import { UserModule } from '../user/user.module';
import { BlockModule } from '../block/block.module';
import { CommentModule } from '../comment/comment.module';
import {
  Feed,
  FeedSchema,
  Poll,
  PollSchema,
  ScheduledStreamNotification,
  ScheduledStreamNotificationSchema,
  Vote,
  VoteSchema
} from './schemas';
import { UtilsModule } from '../utils/utils.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Feed.name,
        schema: FeedSchema
      },
      {
        name: Poll.name,
        schema: PollSchema
      },
      {
        name: Vote.name,
        schema: VoteSchema
      },
      {
        name: ScheduledStreamNotification.name,
        schema: ScheduledStreamNotificationSchema
      }
    ]),
    forwardRef(() => AuthModule),
    forwardRef(() => FileModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => UserModule),
    forwardRef(() => ReactionModule),
    forwardRef(() => SubscriptionModule),
    forwardRef(() => TokenTransactionModule),
    forwardRef(() => FollowModule),
    forwardRef(() => MailerModule),
    forwardRef(() => BlockModule),
    forwardRef(() => CommentModule),
    forwardRef(() => UtilsModule)
  ],
  providers: [
    FeedService, FeedFileService,
    ReactionFeedListener,
    CommentFeedListener,
    PollFeedListener,
    UpdatePerformerFeedListener,
    ScheduledFeedAgendaJob,
    ScheduledStreamNofificationAgendaJob
  ],
  controllers: [
    AdminFeedController,
    PerformerFeedController,
    UserFeedController
  ],
  exports: [
    FeedService
  ]
})
export class FeedModule { }
