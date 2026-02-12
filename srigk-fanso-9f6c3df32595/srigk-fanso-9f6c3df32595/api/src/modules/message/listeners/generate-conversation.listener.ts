import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { NEW_SUBSCRIPTION_CHANNEL } from 'src/modules/subscription/constants';
import { SubscriptionDto } from 'src/modules/subscription/dtos/subscription.dto';
import { toObjectId } from 'src/kernel/helpers/string.helper';
import { InjectModel } from '@nestjs/mongoose';
import { CONVERSATION_TYPE } from '../constants';
import { Conversation } from '../schemas';

const NEW_CONVERSATION_TOPIC = 'NEW_CONVERSATION_TOPIC';

@Injectable()
export class NewSubscriptionListener {
  constructor(
    @InjectModel(Conversation.name) private readonly ConversationModel: Model<Conversation>,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      NEW_SUBSCRIPTION_CHANNEL,
      NEW_CONVERSATION_TOPIC,
      this.handleData.bind(this)
    );
  }

  private async handleData({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.CREATED) return;
    const subscription = event.data as SubscriptionDto;
    const conversation = await this.ConversationModel
      .findOne({
        type: CONVERSATION_TYPE.PRIVATE,
        recipients: {
          $all: [
            { $elemMatch: { sourceId: toObjectId(subscription.userId) } },
            { $elemMatch: { sourceId: toObjectId(subscription.performerId) } }
          ]
        }
      })
      .lean();
    if (!conversation) {
      await this.ConversationModel.create({
        type: CONVERSATION_TYPE.PRIVATE,
        recipients: [
          {
            source: 'user',
            sourceId: toObjectId(subscription.userId)
          },
          {
            source: 'performer',
            sourceId: toObjectId(subscription.performerId)
          }
        ],
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }
  }
}
