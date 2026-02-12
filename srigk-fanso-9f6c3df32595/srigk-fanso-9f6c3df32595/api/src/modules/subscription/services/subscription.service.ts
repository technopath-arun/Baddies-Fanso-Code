import {
  Injectable, Inject, forwardRef, HttpException
} from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import {
  PageableData, EntityNotFoundException, QueueEventListener, QueueMessageService
} from 'src/kernel';
import { UserService, UserSearchService } from 'src/modules/user/services';
import { PerformerService } from 'src/modules/performer/services';
import { UserDto } from 'src/modules/user/dtos';
import * as moment from 'moment';
import { PaymentTransactionDto } from 'src/modules/payment/dtos';
import { PAYMENT_TYPE } from 'src/modules/payment/constants';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { UserSearchRequestPayload } from 'src/modules/user/payloads';
import { EVENT } from 'src/kernel/constants';
import {
  SubscriptionCreatePayload,
  SubscriptionSearchRequestPayload,
  SubscriptionUpdatePayload
} from '../payloads';
import { SubscriptionDto } from '../dtos/subscription.dto';
import { SUBSCRIPTION_CHANNEL, SUBSCRIPTION_STATUS } from '../constants';
import { Subscription } from '../schemas/subscription.schema';

@Injectable()
export class SubscriptionService {
  constructor(
    @InjectModel(Subscription.name)
    private readonly SubscriptionModel: Model<Subscription>,

    @Inject(forwardRef(() => UserSearchService))
    private readonly userSearchService: UserSearchService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
     private readonly queueEventService: QueueMessageService
  ) {}

  public async findById(id: string | ObjectId): Promise<SubscriptionDto> {
    const model = await this.SubscriptionModel.findById(id);
    return SubscriptionDto.fromModel(model);
  }

  public async findBySubscriptionId(
    subscriptionId: string
  ): Promise<SubscriptionDto> {
    const model = await this.SubscriptionModel.findOne({ subscriptionId });
    return SubscriptionDto.fromModel(model);
  }

  // TODO - this function must be updated, not not allow to query like this
  public async findSubscriptionList(query: any) {
    const data = await this.SubscriptionModel.find(query).lean();
    return data;
  }

  public async findByPerformerIdAndUserId(
    performerId: string | ObjectId,
    userId: string | ObjectId
  ) {
    const subscription = await this.SubscriptionModel.findOne({
      performerId,
      userId
    });
    return subscription;
  }

  public async adminCreate(
    data: SubscriptionCreatePayload
  ): Promise<SubscriptionDto> {
    const payload: FilterQuery<Subscription> = { ...data };
    const existSubscription = await this.SubscriptionModel.findOne({
      performerId: payload.performerId,
      userId: payload.userId
    });
    if (
      existSubscription
      && moment(existSubscription.expiredAt).isAfter(moment())
    ) {
      throw new HttpException(
        'You already have an existing subscription!',
        422
      );
    }
    if (existSubscription) {
      existSubscription.expiredAt = new Date(payload.expiredAt);
      existSubscription.updatedAt = new Date();
      existSubscription.subscriptionType = payload.subscriptionType;
      existSubscription.status = SUBSCRIPTION_STATUS.ACTIVE;
      existSubscription.paymentGateway = 'system';
      await existSubscription.save();
      return SubscriptionDto.fromModel(existSubscription);
    }
    payload.createdAt = new Date();
    payload.updatedAt = new Date();
    payload.status = SUBSCRIPTION_STATUS.ACTIVE;
    payload.paymentGateway = 'system';
    const newSubscription = await this.SubscriptionModel.create(payload);
    await Promise.all([
      this.performerService.updateSubscriptionStat(
        newSubscription.performerId,
        1
      ),
      this.userService.increaseStats(newSubscription.userId, {
        'stats.totalSubscriptions': 1
      })
    ]);
    return SubscriptionDto.fromModel(newSubscription);
  }

  public async adminUpdate(
    subscriptionId: string,
    data: SubscriptionUpdatePayload
  ): Promise<SubscriptionDto> {
    const subscription = await this.SubscriptionModel.findById(subscriptionId);
    if (!subscription) {
      throw new EntityNotFoundException();
    }

    const payload: FilterQuery<Subscription> = { ...data };
    subscription.expiredAt = new Date(payload.expiredAt);
    subscription.updatedAt = new Date();
    subscription.subscriptionType = payload.subscriptionType;
    subscription.status = payload.status;
    await subscription.save();
    return SubscriptionDto.fromModel(subscription);
  }

  public async adminSearch(
    req: SubscriptionSearchRequestPayload
  ): Promise<PageableData<SubscriptionDto>> {
    const query: FilterQuery<Subscription> = {
      status: { $ne: SUBSCRIPTION_STATUS.CREATED }
    };
    if (req.performerId) {
      query.performerId = req.performerId;
    }
    if (req.userId) {
      query.userId = req.userId;
    }
    if (req.subscriptionType) {
      query.subscriptionType = req.subscriptionType;
    }
    if (req.q) {
      query.subscriptionId = new RegExp(req.q, 'i');
    }
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.status) {
      query.status = req.status;
      if (req.status === 'suspended') {
        query.status = 'active';
        query.expiredAt = {
          $lt: new Date()
        };
      } else if (req.status === 'active') {
        query.status = 'active';
        query.expiredAt = {
          $gt: new Date()
        };
      }
    }
    let sort: Record<string, SortOrder> = {
      updatedAt: -1
    };
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.SubscriptionModel.find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.SubscriptionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const UIds = data.map((d) => d.userId);
    const PIds = data.map((d) => d.performerId);
    const [users, performers] = await Promise.all([
      UIds.length ? this.userService.findByIds(UIds) : [],
      PIds.length ? this.performerService.findByIds(PIds) : []
    ]);
    const subscriptions = data.map((subscription) => {
      const dto = SubscriptionDto.fromModel(subscription);
      const performer = performers.find(
        (p) => p._id.toString() === subscription.performerId.toString()
      );
      const user = users.find(
        (u) => u._id.toString() === subscription.userId.toString()
      );
      dto.setPerformerInfo(performer);
      dto.setUserInfo(user);
      return dto;
    });
    return {
      data: subscriptions,
      total
    };
  }

  public async performerSearch(
    req: SubscriptionSearchRequestPayload,
    user: UserDto
  ): Promise<PageableData<SubscriptionDto>> {
    const query: FilterQuery<Subscription> = {
      performerId: user._id,
      status: { $ne: SUBSCRIPTION_STATUS.CREATED }
    };
    if (req.userId) {
      query.userId = req.userId;
    }
    if (req.userIds) {
      query.userId = { $in: req.userIds };
    }
    if (req.subscriptionType) {
      query.subscriptionType = req.subscriptionType;
    }
    if (req.status) {
      query.status = req.status;
      if (req.status === 'suspended') {
        query.status = 'active';
        query.expiredAt = {
          $lt: new Date()
        };
      } else if (req.status === 'active') {
        query.status = 'active';
        query.expiredAt = {
          $gt: new Date()
        };
      }
    }
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }

    let sort = {
      updatedAt: -1
    } as any;
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }

    if (req.q) {
      // TODO - this solution is not good, need to be refactored
      const subscriptions = await this.SubscriptionModel.find(query).lean();
      const userIds = subscriptions.map((s) => s.userId);

      const usersSearch = await this.userSearchService.findIdsByKeyword(
        userIds,
        req.q
      );
      const Ids = usersSearch ? usersSearch.map((u) => u._id) : [];
      query.userId = { $in: Ids };
    }
    const [data, total] = await Promise.all([
      this.SubscriptionModel.find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.SubscriptionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const UIds = data.map((d) => d.userId);
    const [users] = await Promise.all([
      UIds.length ? this.userService.findByIds(UIds) : []
    ]);

    const subscriptions = data.map((subscription) => {
      const dto = SubscriptionDto.fromModel(subscription);
      const userSubscription = users.find(
        (u) => u._id.toString() === subscription.userId.toString()
      );
      dto.setUserInfo(userSubscription);
      return dto;
    });
    return {
      data: subscriptions,
      total
    };
  }

  public async userSearch(
    req: SubscriptionSearchRequestPayload,
    user: UserDto
  ): Promise<PageableData<SubscriptionDto>> {
    const query: FilterQuery<Subscription> = {
      userId: user._id,
      status: { $ne: SUBSCRIPTION_STATUS.CREATED }
    };
    if (req.status) {
      query.status = req.status;
      if (req.status === 'suspended') {
        query.status = 'active';
        query.expiredAt = {
          $lt: new Date()
        };
      } else if (req.status === 'active') {
        query.status = 'active';
        query.expiredAt = {
          $gt: new Date()
        };
      }
    }
    if (req.performerId) {
      query.performerId = req.performerId;
    }
    if (req.subscriptionType) {
      query.subscriptionType = req.subscriptionType;
    }

    if (req.q) {
      const users = await this.userSearchService.searchByKeyword({ q: req.q } as UserSearchRequestPayload);
      if (users.length) {
        query.userId = { $in: users.map((u) => u._id) };
      }
    }

    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    let sort: Record<string, SortOrder> = {
      updatedAt: -1
    };
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.SubscriptionModel.find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.SubscriptionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const UIds = data.map((d) => d.userId);
    const PIds = data.map((d) => d.performerId);
    const [users, performers] = await Promise.all([
      UIds.length ? this.userService.findByIds(UIds) : [],
      PIds.length ? this.performerService.findByIds(PIds) : []
    ]);
    const subscriptions = data.map((subscription) => {
      const dto = SubscriptionDto.fromModel(subscription);
      const performer = performers.find(
        (p) => p._id.toString() === subscription.performerId.toString()
      );
      const userSubscription = users.find(
        (u) => u._id.toString() === subscription.userId.toString()
      );
      dto.setPerformerInfo(performer);
      dto.setUserInfo(userSubscription);
      return dto;
    });
    return {
      data: subscriptions,
      total
    };
  }

  public async checkSubscribed(
    performerId: string | ObjectId,
    userId: string | ObjectId
  ): Promise<any> {
    if (performerId.toString() === userId.toString()) {
      return 1;
    }
    return this.SubscriptionModel.countDocuments({
      performerId,
      userId,
      expiredAt: { $gt: new Date() }
    });
  }

  public async performerTotalSubscriptions(performerId: string | ObjectId) {
    const data = await this.SubscriptionModel.countDocuments({
      performerId,
      expiredAt: { $gt: new Date() }
    });
    return data;
  }

  // TODO - check me and update, it is not standard to find
  public async adminUpdateUserStats(): Promise<any> {
    try {
      const [allUsers, allPerformers] = await Promise.all([
        this.userService.find({}),
        this.performerService.find({})
      ]);
      await allUsers.reduce(async (lp, user) => {
        await lp;
        const totalSub = await this.SubscriptionModel.countDocuments({
          userId: user._id,
          status: SUBSCRIPTION_STATUS.ACTIVE
        });
        await this.userService.updateTotalSubscriptions(user._id, totalSub);
        return Promise.resolve();
      }, Promise.resolve());

      await allPerformers.reduce(async (lp, performer) => {
        await lp;
        const totalSub = await this.SubscriptionModel.countDocuments({
          performerId: performer._id,
          status: SUBSCRIPTION_STATUS.ACTIVE
        });
        await this.performerService.updateSubscriberStats(
          performer._id,
          totalSub
        );
        return Promise.resolve();
      }, Promise.resolve());

      return { success: true };
    } catch (error) {
      return { error };
    }
  }

  public async updateStatus(
    id: string | ObjectId,
    status: string
  ): Promise<void> {
    await this.SubscriptionModel.updateOne(
      { _id: id },
      {
        $set: {
          status,
          updatedAt: new Date()
        }
      }
    );
  }

  public async updateSubscriptionId(
    transaction: PaymentTransactionDto,
    subscriptionId: string
  ): Promise<SubscriptionDto> {
    const {
      sourceId: userId,
      performerId,
      _id: transactionId,
      paymentGateway = 'stripe',
      type
    } = transaction;
    let subscription = await this.SubscriptionModel.findOne({
      performerId,
      userId
    });
    if (!subscription) {
      subscription = await this.SubscriptionModel.create({
        createdAt: new Date(),
        updatedAt: new Date(),
        expiredAt: new Date(),
        userId,
        performerId,
        transactionId
      });
    }
    subscription.status = type === PAYMENT_TYPE.FREE_SUBSCRIPTION
      ? SUBSCRIPTION_STATUS.ACTIVE
      : SUBSCRIPTION_STATUS.CREATED;
    subscription.paymentGateway = paymentGateway;
    subscription.subscriptionId = subscriptionId;
    await subscription.save();
    await this.queueEventService.publish(SUBSCRIPTION_CHANNEL, {
      channel: SUBSCRIPTION_CHANNEL,
      eventName: EVENT.CREATED,
      data: SubscriptionDto.fromModel(subscription)
    });
    return SubscriptionDto.fromModel(subscription);
  }

  public async totalSubscriptions(): Promise<number> {
    return this.SubscriptionModel.estimatedDocumentCount();
  }
}
