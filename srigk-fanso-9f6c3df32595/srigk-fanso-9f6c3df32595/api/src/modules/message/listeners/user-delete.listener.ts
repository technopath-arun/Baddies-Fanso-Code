import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { DELETE_USER_CHANNEL } from 'src/modules/user/constants';
import { EVENT } from 'src/kernel/constants';
import { UserDto } from 'src/modules/user/dtos';
import { FileService } from 'src/modules/file/services';
import { DELETE_PERFORMER_CHANNEL } from 'src/modules/performer/constants';
import { InjectModel } from '@nestjs/mongoose';
import { CONVERSATION_TYPE } from '../constants';
import { Conversation, Message, NotificationMessage } from '../schemas';

const DELETE_USER_MESSAGE_TOPIC = 'DELETE_USER_MESSAGE_TOPIC';
const DELETE_PERFORMER_MESSAGE_TOPIC = 'DELETE_PERFORMER_MESSAGE_TOPIC';

@Injectable()
export class DeleteUserMessageListener {
  constructor(
    @InjectModel(Conversation.name)
    private readonly ConversationModel: Model<Conversation>,
    @InjectModel(Message.name)
    private readonly MessageModel: Model<Message>,
    @InjectModel(NotificationMessage.name)
    private readonly NotificationMessageModel: Model<NotificationMessage>,

    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETE_USER_CHANNEL,
      DELETE_USER_MESSAGE_TOPIC,
      this.handleDeleteData.bind(this)
    );
    this.queueEventService.subscribe(
      DELETE_PERFORMER_CHANNEL,
      DELETE_PERFORMER_MESSAGE_TOPIC,
      this.handleDeleteData.bind(this)
    );
  }

  private async handleDeleteData({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const user = event.data as UserDto;
    const conversations = await this.ConversationModel.find({
      recipients: {
        $elemMatch: {
          sourceId: user._id
        }
      },
      type: CONVERSATION_TYPE.PRIVATE
    }).lean();
    const conversationIds = conversations.map((c) => c._id);
    const messages = await this.MessageModel.find({
      senderId: user._id,
      type: 'photo'
    }).lean();
    const messageIds = messages.map((c) => c._id);
    await Promise.all([
      this.NotificationMessageModel.deleteMany({
        recipientId: user._id
      }),
      this.ConversationModel.deleteMany({
        _id: conversationIds
      }),
      this.MessageModel.deleteMany({
        senderId: user._id
      }),
      this.fileService.deleteManyByRefIds(messageIds)
    ]);
  }
}
