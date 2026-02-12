import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import { REACTION_CHANNEL, REACTION_TYPE, REACTION } from 'src/modules/reaction/constants';
import { EVENT } from 'src/kernel/constants';
import { PerformerService } from 'src/modules/performer/services';
import { Model } from 'mongoose';
import { MailerService } from 'src/modules/mailer';
import { UserService } from 'src/modules/user/services';
import { ReactionDto } from 'src/modules/reaction/dtos/reaction.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Feed } from '../schemas';

const REACTION_FEED_CHANNEL = 'REACTION_FEED_CHANNEL';

@Injectable()
export class ReactionFeedListener {
  constructor(
    @InjectModel(Feed.name) private readonly FeedModel: Model<Feed>,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    private readonly queueEventService: QueueMessageService,
    private readonly mailerService: MailerService
  ) {
    this.queueEventService.subscribe(
      REACTION_CHANNEL,
      REACTION_FEED_CHANNEL,
      this.handleReactFeed.bind(this)
    );
  }

  public async handleReactFeed({ data: event }: QueueEvent<Record<string, any>>) {
    if (![EVENT.CREATED, EVENT.DELETED].includes(event.eventName)) {
      return;
    }
    const {
      objectId, objectType, action, createdBy
    } = event.data as ReactionDto;
    if (![REACTION_TYPE.FEED].includes(objectType) || action !== REACTION.LIKE) {
      return;
    }
    if (REACTION.LIKE && event.eventName === EVENT.CREATED) {
      const feed = await this.FeedModel.findById(objectId);
      if (feed) {
        await this.FeedModel.updateOne({ _id: objectId }, { $inc: { totalLike: 1 } });
        await this.performerService.increaseLikeStat(feed.fromSourceId, 1);
        const [performer, user] = await Promise.all([
          this.performerService.findById(feed.fromSourceId),
          this.userService.findById(createdBy)
        ]);
        performer?.email && await this.mailerService.send({
          subject: 'Like content',
          to: performer?.email,
          data: {
            contentType: 'post',
            userName: user?.name || user?.username
          },
          template: 'performer-like-content'
        });
      }
    }
    if (REACTION.LIKE && event.eventName === EVENT.DELETED) {
      const feed = await this.FeedModel.findById(objectId);
      if (feed) {
        await this.FeedModel.updateOne({ _id: objectId }, { $inc: { totalLike: -1 } });
        await this.performerService.increaseLikeStat(feed.fromSourceId, -1);
      }
    }
  }
}
