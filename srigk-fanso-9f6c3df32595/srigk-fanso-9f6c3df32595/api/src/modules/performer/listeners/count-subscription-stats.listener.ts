import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { COUNT_SUBSCRIPTION_STATS_CHANNEL, SUBSCRIPTION_STATUS } from 'src/modules/subscription/constants';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { InjectModel } from '@nestjs/mongoose';
import { Performer, PerformerDocument } from '../schemas';

const HANDLE_PERFORMER_SUBSCRIPTION_TOPIC = 'HANDLE_PERFORMER_SUBSCRIPTION_TOPIC';

@Injectable()
export class PerformerSubscriptionStatsListener {
  constructor(
    @InjectModel(Performer.name) private readonly PerformerModel: Model<PerformerDocument>,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      COUNT_SUBSCRIPTION_STATS_CHANNEL,
      HANDLE_PERFORMER_SUBSCRIPTION_TOPIC,
      this.handler.bind(this)
    );
  }

  private async handler({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    const { performerId } = event.data as Record<string, any>;
    const subscriptions = await this.subscriptionService.findSubscriptionList({
      performerId,
      status: SUBSCRIPTION_STATUS.ACTIVE
    });
    await this.PerformerModel.updateOne({ _id: performerId }, {
      'stats.subscribers': subscriptions.length
    });
  }
}
