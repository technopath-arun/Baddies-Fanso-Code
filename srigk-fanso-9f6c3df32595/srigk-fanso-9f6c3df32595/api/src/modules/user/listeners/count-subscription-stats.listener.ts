import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { COUNT_SUBSCRIPTION_STATS_CHANNEL, SUBSCRIPTION_STATUS } from 'src/modules/subscription/constants';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { InjectModel } from '@nestjs/mongoose';
import { User, UserDocument } from '../schemas/user.schema';

const HANDLE_USER_SUBSCRIPTION_TOPIC = 'HANDLE_USER_SUBSCRIPTION_TOPIC';

@Injectable()
export class UserSubscriptionStatsListener {
  constructor(
    @InjectModel(User.name) private readonly UserModel: Model<UserDocument>,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      COUNT_SUBSCRIPTION_STATS_CHANNEL,
      HANDLE_USER_SUBSCRIPTION_TOPIC,
      this.handler.bind(this)
    );
  }

  private async handler({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    const { userId } = event.data as Record<string, any>;
    const subscriptions = await this.subscriptionService.findSubscriptionList({
      userId,
      status: SUBSCRIPTION_STATUS.ACTIVE
    });
    await this.UserModel.updateOne({ _id: userId }, {
      'stats.totalSubscriptions': subscriptions.length
    });
  }
}
