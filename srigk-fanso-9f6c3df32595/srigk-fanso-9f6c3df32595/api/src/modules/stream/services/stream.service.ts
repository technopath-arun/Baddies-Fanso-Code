import {
  Injectable,
  Inject,
  forwardRef,
  ForbiddenException,
  HttpException
} from '@nestjs/common';
import { PerformerService } from 'src/modules/performer/services';
import {
  FilterQuery, Model, SortOrder
} from 'mongoose';
import { EntityNotFoundException, PageableData } from 'src/kernel';
import { v4 as uuidv4 } from 'uuid';
import { ConversationService } from 'src/modules/message/services';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { PerformerDto } from 'src/modules/performer/dtos';
import * as moment from 'moment';
import { merge, uniq } from 'lodash';
import { UserDto } from 'src/modules/user/dtos';
import { TokenTransactionService } from 'src/modules/token-transaction/services';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { PerformerBlockService } from 'src/modules/block/services';
import { SocketUserService } from '../../socket/services/socket-user.service';
import { PUBLIC_CHAT } from '../constant';
import { StreamOfflineException } from '../exceptions';
import {
  SearchStreamPayload,
  SetDurationPayload,
  StartStreamPayload,
  UpdateStreamPayload
} from '../payloads';
import { StreamDto } from '../dtos';
import { Stream } from '../schemas';

@Injectable()
export class StreamService {
  constructor(
    @InjectModel(Stream.name)
    private readonly StreamModel: Model<Stream>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    private readonly conversationService: ConversationService,
    private readonly socketUserService: SocketUserService,
    @Inject(forwardRef(() => TokenTransactionService))
    private readonly tokenTransactionService: TokenTransactionService,
    private readonly performerBlockService: PerformerBlockService
  ) { }

  public async findById(id: string | ObjectId): Promise<StreamDto> {
    const model = await this.StreamModel.findById(id);
    return StreamDto.fromModel(model);
  }

  public async findByIds(ids: string[] | ObjectId[]): Promise<StreamDto[]> {
    if (!ids.length) return [];
    const streams = await this.StreamModel.find({ _id: { $in: ids } });
    return streams.map((model) => StreamDto.fromModel(model));
  }

  public async findPublicChatByPerformerId(performerId: string | ObjectId): Promise<StreamDto> {
    const model = await this.StreamModel.findOne({
      performerId,
      type: PUBLIC_CHAT
    });
    return StreamDto.fromModel(model);
  }

  async adminSearch(
    req: SearchStreamPayload
  ): Promise<PageableData<StreamDto>> {
    const query: FilterQuery<Stream> = {};
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      const searchValue = { $regex: regexp };
      query.$or = [{ title: searchValue }, { description: searchValue }];
    }
    if (req.performerId) {
      query.performerId = req.performerId;
    }
    if (req.type) {
      query.type = req.type;
    }
    if (req.isFree && typeof req.isFree === 'boolean') {
      query.isFree = req.isFree;
    }
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort: Record<string, SortOrder> = { isStreaming: -1, updatedAt: -1, createdAt: -1 };
    const [data, total] = await Promise.all([
      this.StreamModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.StreamModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = uniq(data.map((d) => d.performerId));
    const [performers] = await Promise.all([
      this.performerService.findByIds(performerIds)
    ]);
    const streams = data.map((stream) => {
      const dto = StreamDto.fromModel(stream);
      const performer = stream.performerId && performers.find((p) => `${p._id}` === `${stream.performerId}`);
      dto.setPerformerInfo(performer);

      return dto;
    });
    return {
      data: streams,
      total
    };
  }

  async userSearch(
    req: SearchStreamPayload,
    user: UserDto
  ): Promise<PageableData<StreamDto>> {
    const query: FilterQuery<Stream> = {
      isStreaming: 1
    };
    if (req.performerId) {
      query.performerId = req.performerId;
    }
    if (req.isFree && typeof req.isFree === 'boolean') {
      query.isFree = req.isFree;
    }

    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      const searchValue = { $regex: regexp };
      query.$or = [{ title: searchValue }, { description: searchValue }];
    }

    const sort: Record<string, SortOrder> = { updatedAt: -1, createdAt: -1 };
    const [data, total] = await Promise.all([
      this.StreamModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.StreamModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = uniq(data.map((d) => d.performerId));
    const [performers, subscriptions, conversations] = await Promise.all([
      this.performerService.findByIds(performerIds),
      user ? this.subscriptionService.findSubscriptionList({
        performerId: { $in: performerIds },
        userId: user._id
      }) : [],
      this.conversationService.findByStreamIds(data.map((s) => s._id))
    ]);
    const streams = data.map((stream) => {
      const dto = StreamDto.fromModel(stream);
      const performer = stream.performerId && performers.find((p) => `${p._id}` === `${stream.performerId}`);
      const subscription = subscriptions.find(
        (s) => `${s.performerId}` === `${stream.performerId}`
      );

      dto.setPerformerInfo(performer);
      dto.setIsSubscribed(subscription);
      const conversation = conversations.find((c) => `${c.streamId}` === `${stream._id}`);
      dto.conversationId = conversation && conversation._id;

      return dto;
    });
    return {
      data: streams,
      total
    };
  }

  public async endSessionStream(streamId: string | ObjectId): Promise<{ ended: boolean }> {
    const stream = await this.StreamModel.findOne({ _id: streamId });
    if (!stream) {
      throw new EntityNotFoundException();
    }
    if (!stream.isStreaming) {
      throw new StreamOfflineException();
    }
    const conversation = await this.conversationService.findByStreamId(stream._id);
    if (!conversation) {
      throw new EntityNotFoundException();
    }
    const roomName = this.getRoomName(conversation._id, conversation.type);
    await this.socketUserService.emitToRoom(
      roomName,
      'admin-end-session-stream',
      {
        streamId: stream._id,
        conversationId: conversation._id,
        createdAt: new Date()
      }
    );
    return { ended: true };
  }

  public async goLive(payload: StartStreamPayload, performer: PerformerDto) {
    const {
      price, isFree, title, description
    } = payload;
    let stream = await this.StreamModel.findOne({
      performerId: performer._id,
      type: PUBLIC_CHAT
    });
    const sessionId = uuidv4();
    if (!stream) {
      stream = new this.StreamModel({
        sessionId,
        performerId: performer._id,
        type: PUBLIC_CHAT
      });
    }
    stream.sessionId = sessionId;
    stream.streamingTime = 0;
    stream.isStreaming = false;
    stream.isFree = isFree;
    stream.price = isFree ? 0 : price;
    stream.title = title;
    stream.description = description;
    stream.stats = { members: 0, likes: 0 };

    const dto = StreamDto.fromModel(stream);
    let conversation = await this.conversationService.findPublicChatByPerformerId(performer._id);
    if (!conversation) {
      conversation = await this.conversationService.createStreamConversation(dto);
    }
    dto.conversationId = conversation._id;
    stream.conversationId = conversation._id;
    await stream.save();
    return { stream: dto, conversation };
  }

  public async editLive(id, payload: UpdateStreamPayload) {
    const stream = await this.StreamModel.findById(id);
    if (!stream) throw new EntityNotFoundException();
    merge(stream, payload);
    await stream.save();
    return StreamDto.fromModel(stream);
  }

  public async joinPublicChat(performerId: string, user: UserDto, countryCode: string) {
    const [stream, conversation] = await Promise.all([
      this.StreamModel.findOne({
        performerId,
        type: PUBLIC_CHAT
      }),
      this.conversationService.findPerformerPublicConversation(performerId)
    ]);

    if (!stream || !conversation) {
      throw new EntityNotFoundException();
    }
    if (!stream.isStreaming) {
      throw new StreamOfflineException();
    }
    if (countryCode && user && !user?.isPerformer) {
      const isBlocked = await this.performerBlockService.checkBlockedCountryByIp(stream.performerId, countryCode);
      if (isBlocked) {
        throw new HttpException('Your country has been blocked by this creator', 403);
      }
    }
    // check block by performer
    if (user && !user?.isPerformer) {
      const blocked = await this.performerBlockService.checkBlockedByPerformer(
        stream.performerId,
        user._id
      );
      if (blocked) throw new HttpException('You has been blocked by this creator', 403);
    }

    const [hasSubscribed, transations] = await Promise.all([
      this.subscriptionService.checkSubscribed(
        performerId,
        user._id
      ),
      !stream.isFree ? this.tokenTransactionService.findSuccessPaymentBySourceId(user._id, {
        sessionId: stream.sessionId
      }) : []
    ]);
    if (!hasSubscribed) throw new ForbiddenException('Please subscribe to join creator\'s live');
    const dto = StreamDto.fromModel(stream).toResponse();
    dto.hasPurchased = transations.length > 0;
    dto.conversationId = conversation._id;
    return { stream: dto, conversation };
  }

  public getRoomName(id: string | ObjectId, roomType: string) {
    return `conversation-${roomType}-${id}`;
  }

  public async updateStreamDuration(
    payload: SetDurationPayload,
    performer: PerformerDto
  ) {
    const { streamId, duration } = payload;
    const stream = await this.StreamModel.findById(streamId);
    if (!stream) {
      throw new EntityNotFoundException();
    }
    if (`${performer._id}` !== `${stream.performerId}`) {
      throw new ForbiddenException();
    }
    if (stream.streamingTime >= duration) {
      return { updated: true };
    }
    stream.streamingTime = duration;
    await stream.save();
    return { updated: true };
  }

  public async updateStreamingStatus(id: string | ObjectId, options: {
    isStreaming: boolean;
    lastStreamingTime?: Date;
    streamingTime?: number;
  }) {
    const {
      isStreaming,
      lastStreamingTime = undefined,
      streamingTime = undefined
    } = options || {};
    const updateQuery: FilterQuery<Stream> = {
      isStreaming
    };
    if (typeof lastStreamingTime !== 'undefined') updateQuery.lastStreamingTime = lastStreamingTime;
    if (typeof streamingTime !== 'undefined') updateQuery.streamingTime = streamingTime;
    await this.StreamModel.updateOne({ _id: id }, updateQuery);
  }

  public async increaseMemberStats(id: string | ObjectId, num = 1) {
    await this.StreamModel.updateOne({ _id: id }, {
      $inc: { 'stats.members': num }
    });
  }
}
