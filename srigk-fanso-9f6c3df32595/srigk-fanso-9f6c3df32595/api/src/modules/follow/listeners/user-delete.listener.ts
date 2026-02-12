import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { DELETE_PERFORMER_CHANNEL } from 'src/modules/performer/constants';
import { PerformerDto } from 'src/modules/performer/dtos';
import { DELETE_USER_CHANNEL } from 'src/modules/user/constants';
import { InjectModel } from '@nestjs/mongoose';
import { Follow } from '../schemas';

const DELETE_PERFORMER_FOLLOW_TOPIC = 'DELETE_PERFORMER_FOLLOW_TOPIC';
const DELETE_USER_FOLLOW_TOPIC = 'DELETE_USER_FOLLOW_TOPIC';

@Injectable()
export class DeletePerformerFollowListener {
  constructor(
    @InjectModel(Follow.name) private readonly FollowModel: Model<Follow>,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETE_PERFORMER_CHANNEL,
      DELETE_PERFORMER_FOLLOW_TOPIC,
      this.handleDeletePerformer.bind(this)
    );
    this.queueEventService.subscribe(
      DELETE_USER_CHANNEL,
      DELETE_USER_FOLLOW_TOPIC,
      this.handleDeleteUser.bind(this)
    );
  }

  private async handleDeletePerformer({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const performer = event.data as PerformerDto;
    await this.FollowModel.deleteMany({
      followingId: performer._id
    });
  }

  private async handleDeleteUser({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const user = event.data as PerformerDto;
    await this.FollowModel.deleteMany({
      followerId: user._id
    });
  }
}
