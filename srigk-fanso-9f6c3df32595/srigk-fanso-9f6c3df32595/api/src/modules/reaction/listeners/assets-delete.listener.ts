import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { DELETED_ASSETS_CHANNEL } from 'src/modules/performer-assets/constants';
import { COMMENT_CHANNEL } from 'src/modules/comment/contants';
import { InjectModel } from '@nestjs/mongoose';
import { React } from '../schemas/reaction.schema';

const DELETE_ASSETS_REACTION_TOPIC = 'DELETE_ASSETS_REACTION_TOPIC';
const DELETE_COMMENT_REACTION_TOPIC = 'DELETE_COMMENT_REACTION_TOPIC';

@Injectable()
export class DeleteAssetsListener {
  constructor(
    @InjectModel(React.name) private readonly ReactionModel: Model<React>,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETED_ASSETS_CHANNEL,
      DELETE_ASSETS_REACTION_TOPIC,
      this.handleDeleteData.bind(this)
    );
    this.queueEventService.subscribe(
      COMMENT_CHANNEL,
      DELETE_COMMENT_REACTION_TOPIC,
      this.handleDeleteData.bind(this)
    );
  }

  private async handleDeleteData({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const { _id } = event.data;
    await this.ReactionModel.deleteMany({
      objectId: _id
    });
  }
}
