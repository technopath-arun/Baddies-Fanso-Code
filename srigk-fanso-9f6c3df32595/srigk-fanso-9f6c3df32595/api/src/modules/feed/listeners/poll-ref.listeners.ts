import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { PerformerService } from 'src/modules/performer/services';
import { UserService } from 'src/modules/user/services';
import { MailerService } from 'src/modules/mailer';
import { InjectModel } from '@nestjs/mongoose';
import { PERFORMER_FEED_CHANNEL, POLL_TARGET_SOURCE, VOTE_FEED_CHANNEL } from '../constants';
import { FeedService } from '../services';
import { Poll } from '../schemas';
import { VoteDto } from '../dtos';

const POLL_FEED_TOPIC = 'POLL_FEED_TOPIC';
const VOTE_POLL_TOPIC = 'VOTE_POLL_TOPIC';

@Injectable()
export class PollFeedListener {
  constructor(
    @InjectModel(Poll.name) private readonly PollModel: Model<Poll>,
    @Inject(forwardRef(() => FeedService))
    private readonly feedService: FeedService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly queueEventService: QueueMessageService,
    private readonly mailerService: MailerService
  ) {
    this.queueEventService.subscribe(
      PERFORMER_FEED_CHANNEL,
      POLL_FEED_TOPIC,
      this.handleRefPoll.bind(this)
    );
    this.queueEventService.subscribe(
      VOTE_FEED_CHANNEL,
      VOTE_POLL_TOPIC,
      this.handleVotePoll.bind(this)
    );
  }

  public async handleRefPoll({ data: event }: QueueEvent<Record<string, any>>) {
    if (![EVENT.CREATED].includes(event.eventName)) {
      return;
    }
    const { pollIds, _id: feedId } = event.data;
    if (!pollIds || !pollIds.length) return;
    if (event.eventName === EVENT.CREATED) {
      await this.PollModel.updateMany({ _id: { $in: pollIds } }, { refId: feedId, fromRef: POLL_TARGET_SOURCE.FEED });
    }
  }

  public async handleVotePoll({ data: event }: QueueEvent<Record<string, any>>) {
    if (![EVENT.CREATED, EVENT.DELETED].includes(event.eventName)) {
      return;
    }
    const { targetId, refId, fromSourceId } = event.data as VoteDto;

    if (event.eventName === EVENT.CREATED) {
      await this.PollModel.updateOne({ _id: targetId }, { $inc: { totalVote: 1 } });
      const [feed, user] = await Promise.all([
        this.feedService.findById(refId),
        this.userService.findById(fromSourceId)
      ]);
      const performer = feed && await this.performerService.findById(feed.fromSourceId);
      performer?.email && await this.mailerService.send({
        subject: 'Voted a poll',
        to: performer?.email,
        data: {
          link: `${process.env.USER_URL}/post/${feed.slug || feed._id}`,
          userName: user?.name || user?.username
        },
        template: 'performer-voted-poll'
      });
    }
  }
}
