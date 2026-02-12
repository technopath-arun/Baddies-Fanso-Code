import {
  Injectable, Inject, ForbiddenException, forwardRef
} from '@nestjs/common';
import { Model } from 'mongoose';
import { QueueMessageService, EntityNotFoundException } from 'src/kernel';
import { UserDto } from 'src/modules/user/dtos';
import { FileService } from 'src/modules/file/services';
import { PerformerService } from 'src/modules/performer/services';
import { UserService } from 'src/modules/user/services';
import { PerformerDto } from 'src/modules/performer/dtos';
import { SocketUserService } from 'src/modules/socket/services/socket-user.service';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { MessageCreatePayload } from '../payloads/message-create.payload';
import {
  MESSAGE_EVENT, MESSAGE_PRIVATE_STREAM_CHANNEL
} from '../constants';
import { IRecipient, MessageDto } from '../dtos';
import { ConversationService } from './conversation.service';
import { MessageListRequest } from '../payloads/message-list.payload';
import { Message } from '../schemas';

@Injectable()
export class StreamMessageService {
  constructor(
    @InjectModel(Message.name)
    private readonly MessageModel: Model<Message>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => ConversationService))
    private readonly conversationService: ConversationService,
    private readonly queueEventService: QueueMessageService,
    private readonly fileService: FileService,
    private readonly socketService: SocketUserService
  ) { }

  // stream message
  public async loadPublicMessages(req: MessageListRequest) {
    const conversation = await this.conversationService.findById(
      req.conversationId
    );
    if (!conversation) {
      throw new EntityNotFoundException();
    }

    const query = { conversationId: conversation._id };
    const [data, total] = await Promise.all([
      this.MessageModel
        .find(query)
        .sort({ createdAt: -1 })
        .lean()
        .limit(req.limit)
        .skip(req.offset),
      this.MessageModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const senderIds = data.map((d) => d.senderId);
    const [users, performers] = await Promise.all([
      senderIds.length ? this.userService.findByIds(senderIds) : [],
      senderIds.length ? this.performerService.findByIds(senderIds) : []
    ]);

    const messages = data.map((message) => {
      const dto = MessageDto.fromModel(message);
      const sender = users.find((u) => `${u?._id}` === `${dto.senderId}`) || performers.find((p) => `${p?._id}` === `${dto.senderId}`);
      dto.setSenderInfo(sender);
      return dto;
    });

    return {
      data: messages,
      total
    };
  }

  public async createStreamMessageFromConversation(
    conversationId: string,
    payload: MessageCreatePayload,
    sender: IRecipient,
    user: UserDto
  ): Promise<MessageDto> {
    const conversation = await this.conversationService.findById(
      conversationId
    );
    if (!conversation) {
      throw new EntityNotFoundException();
    }
    const message = await this.MessageModel.create({
      ...payload,
      senderId: sender.sourceId,
      senderSource: sender.source,
      conversationId: conversation._id
    });
    const dto = MessageDto.fromModel(message);
    dto.setSenderInfo(user);
    await this.queueEventService.publish(MESSAGE_PRIVATE_STREAM_CHANNEL, {
      channel: MESSAGE_PRIVATE_STREAM_CHANNEL,
      eventName: MESSAGE_EVENT.CREATED,
      data: { message: dto, conversation }
    });
    return dto;
  }

  public async deleteAllMessageInConversation(
    conversationId: string | ObjectId,
    user: UserDto | PerformerDto
  ) {
    const conversation = await this.conversationService.findById(
      conversationId
    );
    if (!conversation) {
      throw new EntityNotFoundException();
    }
    if (
      conversation.performerId.toString() !== user._id.toString()
    ) {
      throw new ForbiddenException();
    }

    await this.MessageModel.deleteMany({ conversationId: conversation._id });

    const roomName = `conversation-${conversation.type}-${conversation._id}`;
    await this.socketService.emitToRoom(roomName, `clear_all_messages_${conversation._id}`, {
      conversationId: conversation._id
    });
    return { success: true };
  }
}
