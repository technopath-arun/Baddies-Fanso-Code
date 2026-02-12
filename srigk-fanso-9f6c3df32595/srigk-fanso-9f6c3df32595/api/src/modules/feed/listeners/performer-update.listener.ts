import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT, STATUS } from 'src/kernel/constants';
import { DELETE_PERFORMER_CHANNEL, PERFORMER_UPDATE_STATUS_CHANNEL } from 'src/modules/performer/constants';
import { PerformerDto } from 'src/modules/performer/dtos';
import { InjectModel } from '@nestjs/mongoose';
import { Feed } from '../schemas';

@Injectable()
export class UpdatePerformerFeedListener {
  constructor(
    @InjectModel(Feed.name)
    private readonly FeedModel: Model<Feed>,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETE_PERFORMER_CHANNEL,
      'DELETE_PERFORMER_FEED_TOPIC',
      this.handleData.bind(this)
    );
    this.queueEventService.subscribe(
      PERFORMER_UPDATE_STATUS_CHANNEL,
      'UPDATE_STATUS_PERFORMER_FEED_TOPIC',
      this.handleData.bind(this)
    );
  }

  private async handleData({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    const performer = event.data as PerformerDto;
    if (event.eventName === EVENT.DELETED) {
      // should turn inactive only
      await this.FeedModel.updateMany({
        fromSourceId: performer._id
      }, { status: STATUS.INACTIVE });
    }
    if (event.eventName === EVENT.UPDATED) {
      // should turn inactive only
      await this.FeedModel.updateMany({
        fromSourceId: performer._id
      }, { status: performer.status });
    }
  }
}
