import {
  Injectable,
  Inject,
  forwardRef,
  ForbiddenException
} from '@nestjs/common';
import { EntityNotFoundException, PageableData } from 'src/kernel';
import { FilterQuery, Model } from 'mongoose';
import { toObjectId } from 'src/kernel/helpers/string.helper';
import { UserSearchService, UserService } from 'src/modules/user/services';
import {
  PerformerService,
  PerformerSearchService
} from 'src/modules/performer/services';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { UserDto } from 'src/modules/user/dtos';
import { StreamDto } from 'src/modules/stream/dtos';
import { SocketUserService } from 'src/modules/socket/services/socket-user.service';
import { PerformerBlockService } from 'src/modules/block/services';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { PUBLIC_CHAT } from 'src/modules/stream/constant';
import { PerformerDto } from 'src/modules/performer/dtos';
import { difference } from 'lodash';
import { ConversationSearchPayload, ConversationUpdatePayload } from '../payloads';
import { ConversationDto } from '../dtos';
import { CONVERSATION_TYPE } from '../constants';
import { Conversation, NotificationMessage } from '../schemas';

export interface IRecipient {
  source: string;
  sourceId: ObjectId;
}

@Injectable()
export class ConversationService {
  constructor(
    @InjectModel(Conversation.name)
    private readonly ConversationModel: Model<Conversation>,
    @InjectModel(NotificationMessage.name)
    private readonly NotificationMessageModel: Model<NotificationMessage>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => UserSearchService))
    private readonly userSearchService: UserSearchService,
    @Inject(forwardRef(() => PerformerSearchService))
    private readonly performerSearchService: PerformerSearchService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    @Inject(forwardRef(() => PerformerBlockService))
    private readonly performerBlockService: PerformerBlockService,
    private readonly socketService: SocketUserService
  ) {}

  private async findOneByQuey(
    query: FilterQuery<Conversation>
  ): Promise<ConversationDto> {
    const data = await this.ConversationModel.findOne(query);
    return ConversationDto.fromModel(data);
  }

  public async createStreamConversation(
    stream: StreamDto,
    recipients = []
  ): Promise<ConversationDto> {
    const model = await this.ConversationModel.create({
      streamId: stream._id,
      performerId: stream.performerId,
      recipients: recipients || [],
      name: `${stream.type} stream session ${stream.sessionId}`,
      type: `stream_${stream.type}`,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return ConversationDto.fromModel(model);
  }

  public async createPrivateConversation(
    sender: IRecipient,
    receiver: IRecipient
  ): Promise<ConversationDto> {
    let conversation = await this.ConversationModel.findOne({
      type: CONVERSATION_TYPE.PRIVATE,
      recipients: {
        $all: [
          { $elemMatch: { sourceId: toObjectId(sender.sourceId) } },
          { $elemMatch: { sourceId: toObjectId(receiver.sourceId) } }
        ]
      }
    }).lean();
    if (!conversation) {
      conversation = await this.ConversationModel.create({
        type: CONVERSATION_TYPE.PRIVATE,
        recipients: [sender, receiver],
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }

    const dto = ConversationDto.fromModel(conversation);
    dto.totalNotSeenMessages = 0;
    if (receiver.source === 'user') {
      dto.isSubscribed = true;
      const user = await this.userService.findById(receiver.sourceId);
      dto.setRecipientInfo(user);
    } else {
      const per = await this.performerService.findById(receiver.sourceId);
      dto.setRecipientInfo(per);
      if (per) {
        const subscribed = await this.subscriptionService.checkSubscribed(
          per._id,
          sender.sourceId
        );
        dto.setIsSubscribed(!!subscribed);
      }
    }
    return dto;
  }

  public async updateConversationName(
    id: string,
    user: UserDto,
    payload: ConversationUpdatePayload
  ): Promise<ConversationDto> {
    const conversation = await this.ConversationModel.findById(id);
    if (!conversation) throw new EntityNotFoundException();
    if (`${conversation.performerId}` !== `${user._id}`) throw new ForbiddenException();
    conversation.name = payload.name;
    await conversation.save();
    if (conversation.streamId) {
      await this.socketService.emitToRoom(
        `conversation-${conversation.type}-${conversation._id}`,
        'change-stream-info',
        { conversation }
      );
    }
    return ConversationDto.fromModel(conversation);
  }

  public async getList(
    req: ConversationSearchPayload,
    sender: IRecipient,
    countryCode: string
  ): Promise<PageableData<ConversationDto>> {
    const query: FilterQuery<Conversation> = {
      recipients: {
        $elemMatch: {
          sourceId: toObjectId(sender.sourceId)
        }
      }
    };
    if (req.type) {
      query.type = req.type;
    }

    let data = [];
    let total = 0;

    // refilter model name
    // it is not really good but resolve current issues
    // must be the first
    if (req.keyword) {
      // get all this user group and filter
      const conversations = await this.ConversationModel.find(query)
        .sort({
          isPinned: -1,
          pinnedAt: -1,
          lastMessageCreatedAt: -1,
          updatedAt: -1
        })
        .limit(1000); // limit right now, we should check if need more query, or move search to client side, this query is not good
      if (!conversations.length) {
        return {
          data: [],
          total: 0
        };
      }

      const ids = conversations.reduce((results, c) => {
        const recipient = c.recipients?.find(
          (r) => r.sourceId.toString() !== sender.sourceId.toString()
        );
        if (recipient) results.push(recipient.sourceId);
        return results;
      }, []);
      if (!ids.length) {
        return {
          data: [],
          total: 0
        };
      }
      let usersSearch: Array<PerformerDto | UserDto> = [];
      if (sender.source === 'user') {
        usersSearch = await this.performerSearchService.findIdsByKeyword(
          ids,
          req.keyword
        );
      } else if (sender.source === 'performer') {
        usersSearch = await this.userSearchService.findIdsByKeyword(
          ids,
          req.keyword
        );
      }

      const userIdList = usersSearch.map((u) => u._id.toString());
      // we now respond all found results! need to recheck FE
      const foundConversations = conversations.filter((c) => {
        const found = c.recipients?.find((r) => userIdList.includes(r.sourceId.toString()));
        return !!found;
      });
      data = foundConversations;
      total = foundConversations.length;
    } else {
      [data, total] = await Promise.all([
        this.ConversationModel.find(query)
          .limit(req.limit)
          .skip(req.offset)
          .sort({ lastMessageCreatedAt: -1, updatedAt: -1 })
          .lean(),
        this.ConversationModel.countDocuments(query)
      ]);
    }

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const recipientIds = data.map((c) => {
      const re = (c?.recipients || []).find(
        (rep: any) => `${rep?.sourceId}` !== `${sender.sourceId}`
      );
      if (re) {
        return re.sourceId;
      }
      return null;
    });
    const conversationIds = data.map((d) => d._id);
    let subscriptions = [];
    let blockedUsers = null;
    let blockCountries = [];
    const [notifications] = await Promise.all([
      this.NotificationMessageModel.find({
        conversationId: { $in: conversationIds },
        recipientId: sender.sourceId
      })
    ]);
    const recipients = ((sender.source === 'user'
      ? await this.performerService.findByIds(recipientIds)
      : await this.userService.findByIds(recipientIds)) as any) || [];
    if (sender.source === 'user') {
      if (recipients) {
        const pIds = recipients.map((p) => p._id);
        subscriptions = await this.subscriptionService.findSubscriptionList({
          performerId: { $in: pIds },
          userId: sender.sourceId,
          expiredAt: { $gt: new Date() }
        });
        blockCountries = await this.performerBlockService.findBlockCountryBySourceIds(pIds);
        blockedUsers = await this.performerBlockService.findBlockUserBySourceIds(
          pIds,
          sender.sourceId
        );
      }
    }

    const conversations = data.map((model) => {
      const conversation = ConversationDto.fromModel(model);
      const recipient = conversation.recipients.find(
        (rep) => `${rep.sourceId}` !== `${sender.sourceId}`
      );
      if (recipient) {
        conversation.setIsSubscribed(sender.source === 'performer');
        const recipientInfo = recipients.find(
          (r) => `${r._id}` === `${recipient.sourceId}`
        );
        if (recipientInfo) {
          conversation.setRecipientInfo(recipientInfo);
          if (sender.source === 'user') {
            let isBlocked = false;
            if (blockedUsers.length) {
              const isBlockedUser = blockedUsers.find(
                (s) => `${s.sourceId}` === `${recipient.sourceId}`
              );
              isBlocked = !!isBlockedUser;
            }
            if (countryCode && !isBlocked) {
              const isBlockeCountry = blockCountries.find(
                (b) => `${b.sourceId}` === `${recipient.sourceId}`
                  && b.countryCodes.includes(countryCode)
              );
              isBlocked = !!isBlockeCountry;
            }
            const isSubscribed = subscriptions.find(
              (s) => `${s.performerId}` === `${recipientInfo._id}`
            );
            conversation.setIsSubscribed(!!isSubscribed);
            conversation.setIsBlocked(!!isBlocked);
          }
        }
        // TODO - rename
        conversation.totalNotSeenMessages = 0;
        if (notifications.length) {
          const conversationNotifications = notifications.find(
            (n) => n.conversationId.toString() === conversation._id.toString()
          );
          conversation.totalNotSeenMessages = conversationNotifications?.totalNotReadMessage || 0;
        }
      }

      return conversation;
    });

    return {
      data: conversations,
      total
    };
  }

  public async findById(id: string | ObjectId) {
    const conversation = await this.ConversationModel.findById(id);
    return conversation;
  }

  public async findPerformerPublicConversation(
    performerId: string | ObjectId
  ): Promise<ConversationDto> {
    const data = await this.ConversationModel.findOne({
      type: `stream_${CONVERSATION_TYPE.PUBLIC}`,
      performerId
    })
      .lean()
      .exec();
    return ConversationDto.fromModel(data);
  }

  public async addRecipient(
    conversationId: string | ObjectId,
    recipient: IRecipient
  ) {
    await this.ConversationModel.updateOne(
      { _id: conversationId },
      { $addToSet: { recipients: recipient } }
    );
  }

  public async findByStreamIds(ids) {
    if (!ids.length) return [];
    const data = await this.ConversationModel.find({
      streamId: { $in: ids }
    }).lean();
    return data.map((d) => ConversationDto.fromModel(d));
  }

  public async findByStreamId(
    streamId: string | ObjectId
  ): Promise<ConversationDto> {
    return this.findOneByQuey({ streamId });
  }

  public async findPublicChatByPerformerId(
    performerId: string | ObjectId
  ): Promise<ConversationDto> {
    return this.findOneByQuey({
      type: `stream_${PUBLIC_CHAT}`,
      performerId
    });
  }

  public async deleteOne(id: string | ObjectId): Promise<any> {
    return this.ConversationModel.deleteOne({ _id: id });
  }

  public async getBroadcastConversationIds(performerId: any, userIds: string[]) {
    const sender = {
      source: 'performer',
      sourceId: performerId
    };
    const conversations = await this.ConversationModel.find({
      $and: [
        { type: CONVERSATION_TYPE.PRIVATE },
        {
          recipients: {
            $elemMatch: {
              source: 'user',
              sourceId: { $in: userIds }
            }
          }
        },
        {
          recipients: {
            $elemMatch: sender
          }
        }]
    }).lean().exec();
    const recipientIds = conversations.map((c) => {
      const re = c.recipients.find(
        (rep) => `${rep.sourceId}` !== `${sender.sourceId}`
      );
      if (re) {
        return `${re.sourceId}`;
      }
      return null;
    });
    const diffIds = difference(userIds, recipientIds);
    if (diffIds.length > 0) {
      // eslint-disable-next-line no-restricted-syntax
      for (const recipientId of diffIds) {
        // eslint-disable-next-line no-await-in-loop
        let conversation = await this.ConversationModel.findOne({
          type: CONVERSATION_TYPE.PRIVATE,
          recipients: {
            $all: [
              sender,
              {
                source: 'user',
                sourceId: recipientId
              }
            ]
          }
        });
        if (!conversation) {
          // eslint-disable-next-line no-await-in-loop
          conversation = recipientId && await this.ConversationModel.create({
            type: CONVERSATION_TYPE.PRIVATE,
            recipients: [sender, {
              source: 'user',
              sourceId: recipientId
            }],
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }
        conversation && conversations.push(conversation);
      }
    }
    return conversations;
  }
}
