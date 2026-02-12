import {
  Injectable, Inject, forwardRef, NotFoundException
} from '@nestjs/common';
import {
  QueueEvent, QueueMessageService, StringHelper
} from 'src/kernel';
import { Model } from 'mongoose';
import { SocketUserService } from 'src/modules/socket/services/socket-user.service';
import { StreamService } from 'src/modules/stream/services';
import { FileService } from 'src/modules/file/services';
import { InjectModel } from '@nestjs/mongoose';
import {
  MESSAGE_CHANNEL, MESSAGE_EVENT, MESSAGE_PRIVATE_STREAM_CHANNEL
} from '../constants';
import { MessageDto } from '../dtos';
import {
  Conversation, Message, MessageDocument, NotificationMessage
} from '../schemas';

const MESSAGE_NOTIFY = 'MESSAGE_NOTIFY';
const MESSAGE_STREAM_NOTIFY = 'MESSAGE_STREAM_NOTIFY';

@Injectable()
export class MessageListener {
  constructor(
    @InjectModel(Conversation.name) private readonly ConversationModel: Model<Conversation>,
    @InjectModel(Message.name) private readonly MessageModel: Model<Message>,
    @InjectModel(NotificationMessage.name) private readonly NotificationMessageModel: Model<NotificationMessage>,

    @Inject(forwardRef(() => StreamService))
    private readonly streamService: StreamService,
    @Inject(forwardRef(() => FileService))
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService,
    private readonly socketUserService: SocketUserService
  ) {
    this.queueEventService.subscribe(
      MESSAGE_CHANNEL,
      MESSAGE_NOTIFY,
      this.handleMessage.bind(this)
    );
    this.queueEventService.subscribe(
      MESSAGE_PRIVATE_STREAM_CHANNEL,
      MESSAGE_STREAM_NOTIFY,
      this.handleStreamMessage.bind(this)
    );
  }

  private async handleMessage({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (![MESSAGE_EVENT.CREATED, MESSAGE_EVENT.DELETED].includes(event.eventName)) return;
    // const message = event.data as MessageDto;

    const message = (
      event.eventName === MESSAGE_EVENT.CREATED
        ? event.data
        : event.data.message
    ) as MessageDto;

    const conversation = await this.ConversationModel
      .findOne({ _id: message.conversationId })
      .lean()
      .exec();

    if (!conversation) return;
    const recipient = conversation.recipients.find(
      (r) => r.sourceId.toString() !== message.senderId.toString()
    );
    if (event.eventName === MESSAGE_EVENT.CREATED) {
      await this.updateNotification(conversation, recipient);
      await this.handleSent(recipient.sourceId, message);
      await this.updateLastMessage(conversation, message);
    } else if (event.eventName === MESSAGE_EVENT.DELETED) {
      const lastMessage = await this.MessageModel
        .findOne({ conversationId: conversation._id })
        .sort({ createdAt: -1 });
      await this.handleDelete(recipient.sourceId, message);
      await this.updateLastMessage(conversation, lastMessage);
    }
  }

  private async updateLastMessage(conversation, message: MessageDto | MessageDocument): Promise<void> {
    const lastMessage = StringHelper.truncate(message.text || '', 30);
    const lastSenderId = message.senderId;
    const lastMessageCreatedAt = message.createdAt;
    await this.ConversationModel.updateOne({ _id: conversation._id }, {
      $set: {
        lastMessage,
        lastSenderId,
        lastMessageCreatedAt
      }
    });
  }

  public async handleDeleteMessage({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== MESSAGE_EVENT.DELETED) return;
    const { message, lastMessage } = event.data;
    const conversation = await this.ConversationModel.findById(
      message.conversationId
    );
    if (!conversation) throw new NotFoundException();
    const recipient = conversation.recipients.find(
      (r) => r.sourceId.toString() !== message.senderId.toString()
    );
    await this.socketUserService.emitToUsers(
      recipient.sourceId?.toString(),
      'message_deleted',
      {
        message,
        lastMessage
      }
    );
  }

  // eslint-disable-next-line consistent-return
  private async updateNotification(conversation, recipient): Promise<void> {
    await this.NotificationMessageModel.updateOne(
      {
        recipientId: recipient.sourceId,
        conversationId: conversation._id
      },
      {
        $inc: { totalNotReadMessage: 1 },
        updatedAt: new Date()
      },
      {
        upsert: true
      }
    );
    const notifications = await this.NotificationMessageModel.find({
      recipientId: recipient.sourceId,
      totalNotReadMessage: { $gt: 0 }
    }).lean();
    await this.notifyCountingNotReadMessageInConversation(recipient.sourceId, notifications.length);
  }

  private async notifyCountingNotReadMessageInConversation(receiverId, total): Promise<void> {
    await this.socketUserService.emitToUsers(receiverId, 'nofify_read_messages_in_conversation', { total });
  }

  private async handleSent(recipientId, message): Promise<void> {
    await this.socketUserService.emitToUsers(recipientId, 'message_created', message);
  }

  private async handleDelete(recipientId, message): Promise<void> {
    await this.socketUserService.emitToUsers(recipientId, 'message_deleted', message);
  }

  private async handleStreamMessage({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (![MESSAGE_EVENT.CREATED, MESSAGE_EVENT.DELETED].includes(event.eventName)) return;
    const { message, conversation } = event.data;
    const roomName = this.streamService.getRoomName(conversation._id, conversation.type);
    await this.socketUserService.emitToRoom(roomName, `message_${event.eventName}_conversation_${conversation._id}`, message);
  }
}
