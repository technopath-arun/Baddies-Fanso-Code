import {
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  forwardRef
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { flatten } from 'lodash';
import { ObjectId } from 'mongodb';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { PURCHASE_ITEM_STATUS, PURCHASE_ITEM_TARTGET_TYPE } from 'src/modules/token-transaction/constants';
import { TokenTransactionSearchService, TokenTransactionService } from 'src/modules/token-transaction/services';
import { ROLE_USER, STATUS_ACTIVE } from 'src/modules/user/constants';
import { FilterQuery, Model } from 'mongoose';
import {
  EntityNotFoundException,
  QueueMessageService,
  getConfig
} from 'src/kernel';
import { FileDto } from 'src/modules/file';
import { REF_TYPE } from 'src/modules/file/constants';
import { FileService } from 'src/modules/file/services';
import { PerformerService } from 'src/modules/performer/services';
import { UserDto } from 'src/modules/user/dtos';

import { UserService } from 'src/modules/user/services';
import {
  CONVERSATION_TYPE,
  MESSAGE_CHANNEL, MESSAGE_EVENT, MESSAGE_PRIVATE_STREAM_CHANNEL,
  TO_SOURCE
} from '../constants';
import { CreateMessageToSourcePayload, MessageCreatePayload } from '../payloads/message-create.payload';

import { IRecipient, MessageDto } from '../dtos';
import { MessageListRequest } from '../payloads/message-list.payload';
import { Message } from '../schemas';
import { ConversationService } from './conversation.service';

@Injectable()
export class MessageService {
  constructor(
    @InjectModel(Message.name) private readonly MessageModel: Model<Message>,

    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => ConversationService))
    private readonly conversationService: ConversationService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    @Inject(forwardRef(() => TokenTransactionService))
    private readonly tokenTransactionService: TokenTransactionService,
    @Inject(forwardRef(() => TokenTransactionSearchService))
    private readonly tokenTransactionSearchService: TokenTransactionSearchService,
    private readonly queueEventService: QueueMessageService,
    private readonly fileService: FileService
  ) { }

  public async validatePhotoFile(
    file: FileDto,
    sender: UserDto,
    isPublic = false
  ) {
    if (!file.isImage()) {
      await this.fileService.remove(file._id);
      throw new HttpException('Invalid photo file', 422);
    }
    await this.fileService.queueProcessPhoto(file._id, sender, {
      thumbnailSize: !isPublic
        ? getConfig('image').blurThumbnail
        : getConfig('image').originThumbnail
    });
  }

  public async validateVideoFile(
    video: FileDto,
    sender: UserDto
  ): Promise<any> {
    if (!video.isVideo()) {
      await this.fileService.remove(video._id);
      throw new HttpException('Invalid video file', 422);
    }
    await this.fileService.queueProcessVideo(video._id, sender, {
      count: 1
    });
    return true;
  }

  public async createPrivateMessage(
    conversationId: string | ObjectId,
    payload: MessageCreatePayload,
    sender: IRecipient,
    user: UserDto
  ): Promise<MessageDto> {
    const conversation = await this.conversationService.findById(conversationId);
    if (!conversation) {
      throw new EntityNotFoundException();
    }
    const found = conversation.recipients.find(
      (recipient) => `${recipient?.sourceId}` === `${user?._id}`
    );
    if (!found) {
      throw new EntityNotFoundException();
    }
    const message = await this.MessageModel.create({
      ...payload,
      senderId: sender.sourceId,
      senderSource: sender.source,
      conversationId: conversation._id
    });

    if (payload.fileIds && payload.fileIds.length) {
      const files = await this.fileService.findByIds(payload.fileIds);
      const newfileIds = [];
      await files.reduce(async (lp, file) => {
        await lp;
        if (!file.isVault) {
          await this.fileService.addRef(file._id, {
            itemId: message._id,
            itemType: REF_TYPE.MESSAGE
          });
          newfileIds.push(file._id);
          return Promise.resolve();
        }
        const type = file.mimeType.includes('image')
          ? 'message-photo'
          : 'message-video';
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(
          file,
          user,
          getConfig('file').messageDir,
          type
        );
        newfileIds.push(newFile._id);
        return Promise.resolve();
      }, Promise.resolve());
      // eslint-disable-next-line no-param-reassign
      message.fileIds = newfileIds;
      message.save();
    }
    const files = message.fileIds
      ? await this.fileService.findByIds(message.fileIds)
      : [];
    const dto = MessageDto.fromModel(message);
    await dto.setFiles(files, {
      canView: true
    });
    dto.setSenderInfo(user);
    await this.queueEventService.publish(MESSAGE_CHANNEL, {
      channel: MESSAGE_CHANNEL,
      eventName: MESSAGE_EVENT.CREATED,
      data: dto
    });
    await dto.setFiles(files, {
      canView: true
    });
    dto.isBought = true;
    return dto;
  }

  public async checkAuth(req: any, user: UserDto) {
    const { query } = req;
    if (!query.messageId) {
      throw new ForbiddenException();
    }
    if ((user.roles && user.roles.indexOf('admin') > -1) || user.isPerformer) {
      return true;
    }
    const message = await this.MessageModel.findById(query.messageId);
    if (!message) throw new EntityNotFoundException();
    if (`${user._id}` === `${message.senderId}`) {
      return true;
    }
    let isSubscribed = false;
    if (!message.isSale) {
      // check subscription
      const subscribed = await this.subscriptionService.checkSubscribed(
        message.senderId,
        user._id
      );
      isSubscribed = !!subscribed;
      if (!isSubscribed) {
        throw new ForbiddenException();
      }
      return true;
    }
    if (message.isSale) {
      if (!message.price) {
        return true;
      }
      // check bought
      const bought = await this.tokenTransactionService.checkBought(
        message,
        user
      );
      if (!bought) {
        throw new ForbiddenException();
      }
      return true;
    }
    throw new ForbiddenException();
  }

  public async loadPrivateMessages(req: MessageListRequest, user: UserDto) {
    const conversation = await this.conversationService.findById(
      req.conversationId
    );
    if (!conversation) {
      throw new EntityNotFoundException();
    }

    const found = conversation.recipients.find(
      (recipient) => `${recipient?.sourceId}` === `${user?._id}`
    );
    if (!found) {
      throw new EntityNotFoundException();
    }

    const query: FilterQuery<Message> = { conversationId: conversation._id };
    const [data, total] = await Promise.all([
      this.MessageModel.find(query)
        .sort({ createdAt: -1 })
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.MessageModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const fileIds = flatten(data.map((d) => d?.fileIds || []));
    const senderIds = data.map((d) => d.senderId);
    const messageIds = data.map((d) => d._id);

    const [files, users, performers, transactions] = await Promise.all([
      fileIds.length ? this.fileService.findByIds(fileIds) : [],
      this.userService.findByIds(senderIds),
      this.performerService.findByIds(senderIds),
      this.tokenTransactionSearchService.findByQuery({
        sourceId: user._id,
        targetId: { $in: messageIds },
        target: PURCHASE_ITEM_TARTGET_TYPE.MESSAGE,
        status: PURCHASE_ITEM_STATUS.SUCCESS
      })
    ]);

    const messages = await data.reduce(async (cb, m) => {
      const results = await cb;
      const dto = MessageDto.fromModel(m);

      if (m?.fileIds && m.fileIds?.length > 0 && files && files.length > 0) {
        const _files = files.filter((f) => `${m.fileIds}`.includes(`${f._id}`));
        await dto.setFiles(_files, {
          canView: true
        });
      }

      const sender = users.find((u) => `${u?._id}` === `${dto.senderId}`)
          || performers.find((p) => `${p?._id}` === `${dto.senderId}`);
      dto.setSenderInfo(sender);

      const bought = transactions.find(
        (transaction) => `${transaction.targetId}` === `${dto._id}`
      );
      dto.isBought = !!bought;

      if ((dto.isSale && !dto.price) || user.isPerformer) {
        dto.isBought = true;
      }

      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: messages,
      total
    };
  }

  public async deleteMessage(messageId: string, user: UserDto): Promise<MessageDto> {
    const message: any = await this.MessageModel.findById(messageId);
    if (!message) {
      throw new EntityNotFoundException();
    }
    if (
      user.roles
      && !user.roles.includes('admin')
      && message.senderId.toString() !== user._id.toString()
    ) {
      throw new ForbiddenException();
    }
    await message.deleteOne();
    message.fileIds
      && message.fileIds.length > 0
      && (await this.fileService.removeMany(message.fileIds));
    if (message.fileIds && message.fileIds.length > 0) {
      const promises = message.fileIds.map(async (fileId) => {
        await this.fileService.removeRefItem(fileId, {
          itemId: message._id,
          itemType: REF_TYPE.MESSAGE
        });
        await this.fileService.removeIfNotHaveRef(fileId);
      });
      await Promise.all(promises);
    }
    if (message.conversationId) {
      const conversation = await this.conversationService.findById(
        message.conversationId
      );
      const channel = conversation.type === CONVERSATION_TYPE.PRIVATE
        ? MESSAGE_CHANNEL
        : MESSAGE_PRIVATE_STREAM_CHANNEL;
      const data = conversation.type === CONVERSATION_TYPE.PRIVATE
        ? message
        : { message, conversation };
      await this.queueEventService.publish(channel, {
        channel,
        eventName: MESSAGE_EVENT.DELETED,
        data
      });
    }
    return MessageDto.fromModel(message);
  }

  public findById(id: string | ObjectId) {
    return this.MessageModel.findById(id);
  }

  public async getVideoFileStatus(feedId: string, fileId: string, user: UserDto) {
    const message = await this.MessageModel.findById(feedId);
    if (!message) throw new EntityNotFoundException();
    const [file, conversation] = await Promise.all([
      this.fileService.findById(fileId),
      this.conversationService.findById(message.conversationId)
    ]);
    if (!file || !conversation) throw new EntityNotFoundException();
    const found = conversation.recipients.find(
      (recipient) => `${recipient?.sourceId}` === `${user?._id}`
    );
    if (!found) {
      throw new EntityNotFoundException();
    }

    // check if PPV content
    const [isSubscribed, isBought] = await Promise.all([
      this.subscriptionService.checkSubscribed(message.senderId, user._id),
      this.tokenTransactionService.checkBought(message, user)
    ]);
    const canView = isBought || (!message.isSale && isSubscribed) || !message.price || `${message.senderId}` === `${user._id}`;

    const dto = FileDto.fromModel(file);
    const data = await dto.toPublicResponse({ canView });
    return data;
  }

  public async sendMessageToSource(modelId: ObjectId, payload: CreateMessageToSourcePayload) {
    const { toSource, text } = payload;
    let userIds = payload.sourceIds || [];
    let conversations = [];
    let users = [];
    if ([TO_SOURCE.SELECTED_SUBSCRIBERS, TO_SOURCE.SELECTED_USERS].includes(toSource)) {
      if (!userIds.length) throw new HttpException('Missing selected users!', 422);
      users = await this.userService.findByIds(userIds);
      conversations = await this.conversationService.getBroadcastConversationIds(modelId, userIds);
    }
    if (toSource === TO_SOURCE.ALL_USERS) {
      users = await this.userService.find({ status: STATUS_ACTIVE, roles: ROLE_USER });
      userIds = users.map((u) => `${u._id}`);
      conversations = await this.conversationService.getBroadcastConversationIds(modelId, userIds);
    }
    if (toSource === TO_SOURCE.ALL_SUBSCRIBERS) {
      const subscriptions = await this.subscriptionService.findSubscriptionList({
        performerId: modelId
      });
      userIds = subscriptions.map((s) => `${s.userId}`);
      users = await this.userService.findByIds(userIds);
      conversations = await this.conversationService.getBroadcastConversationIds(modelId, userIds);
    }
    const files = payload.fileIds ? await this.fileService.findByIds(payload.fileIds) : [];
    await conversations.reduce(async (cb, conversation) => {
      await cb;
      const recipient = conversation.recipients.find(
        (rep) => `${rep.sourceId}` !== `${modelId}`
      );
      const user = recipient && users.find((u) => `${u._id}` === `${recipient.sourceId}`);
      // eslint-disable-next-line no-await-in-loop
      const message = await this.MessageModel.create({
        ...payload,
        text: text.includes('FNAME') ? text.replaceAll('FNAME', user.name || user.firstName) : text,
        senderId: modelId,
        senderSource: 'performer',
        conversationId: conversation._id
      });
      const dto = MessageDto.fromModel(message);
      await dto.setFiles(files, {
        canView: true
      });
      dto.setSenderInfo(user);
      await this.queueEventService.publish(MESSAGE_CHANNEL, {
        channel: MESSAGE_CHANNEL,
        eventName: MESSAGE_EVENT.CREATED,
        data: dto
      });
      return Promise.resolve();
    }, Promise.resolve());
    return { sent: true };
  }

  public async findOneByRequest(req: any) {
    const message = await this.MessageModel.findOne(req);
    return message;
  }
}
