import {
  HttpException,
  Inject,
  Injectable,
  forwardRef
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { flattenDeep, uniq } from 'lodash';
import * as moment from 'moment';
import { ObjectId } from 'mongodb';
import { FilterQuery, Model, Types } from 'mongoose';
import {
  EntityNotFoundException,
  QueueMessageService,
  getConfig
} from 'src/kernel';
import { EVENT, STATUS } from 'src/kernel/constants';
import { isObjectId, toObjectId } from 'src/kernel/helpers/string.helper';
import { PerformerBlockService } from 'src/modules/block/services';
import { FileDto } from 'src/modules/file';
import { REF_TYPE } from 'src/modules/file/constants';
import { FileService } from 'src/modules/file/services';
import { FollowService } from 'src/modules/follow/services/follow.service';
import { PerformerService } from 'src/modules/performer/services';
import { REACTION } from 'src/modules/reaction/constants';
import { ReactionService } from 'src/modules/reaction/services/reaction.service';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { TokenTransactionSearchService, TokenTransactionService } from 'src/modules/token-transaction/services';
import { UserDto } from 'src/modules/user/dtos';
import {
  FEED_SOURCE,
  FEED_TYPE,
  FEED_TYPES,
  PERFORMER_FEED_CHANNEL,
  POLL_TARGET_SOURCE,
  VOTE_FEED_CHANNEL
} from '../constants';
import { FeedDto, PollDto } from '../dtos';
import { AlreadyVotedException, InvalidFeedTypeException, PollExpiredException } from '../exceptions';
import { FeedCreatePayload, FeedSearchRequest, PollCreatePayload } from '../payloads';
import {
  Feed, FeedDocument, Poll, ScheduledStreamNotification, Vote
} from '../schemas';

@Injectable()
export class FeedService {
  constructor(
    @InjectModel(Feed.name) private readonly FeedModel: Model<Feed>,
    @InjectModel(Poll.name) private readonly PollModel: Model<Poll>,
    @InjectModel(Vote.name) private readonly VoteModel: Model<Vote>,
    @InjectModel(ScheduledStreamNotification.name)
    private readonly ScheduledStreamNotificationModel: Model<ScheduledStreamNotification>,
    @Inject(forwardRef(() => FollowService))
    private readonly followService: FollowService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => TokenTransactionSearchService))
    private readonly tokenTransactionSearchService: TokenTransactionSearchService,
    @Inject(forwardRef(() => TokenTransactionService))
    private readonly tokenTransactionService: TokenTransactionService,
    @Inject(forwardRef(() => ReactionService))
    private readonly reactionService: ReactionService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    @Inject(forwardRef(() => FileService))
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService,
    private readonly performerBlockService: PerformerBlockService
  ) {
  }

  public async findBySourceId(fromSourceId: string | ObjectId): Promise<FeedDto[]> {
    const items = await this.FeedModel.find({ fromSourceId }).lean();
    return items.map((item) => FeedDto.fromModel(item));
  }

  public async findById(id: string | ObjectId): Promise<FeedDto> {
    const data = await this.FeedModel.findById(id);
    return FeedDto.fromModel(data);
  }

  public async findByIds(ids: string[] | ObjectId[] | ObjectId[]): Promise<FeedDto[]> {
    if (!ids.length) return [];
    const items = await this.FeedModel.find({ _id: { $in: ids } }).lean();
    return items.map((item) => FeedDto.fromModel(item));
  }

  public async findAllByPerformerId(performerId: string | ObjectId, options: {
    limit: number;
    offset: number;
    sortBy?: string;
  }): Promise<FeedDto[]> {
    const {
      limit, offset, sortBy = 'createdAt'
    } = options;
    const models = await this.FeedModel.find({ fromSourceId: performerId })
      .limit(limit)
      .skip(offset)
      .sort({
        [sortBy]: 'asc'
      })
      .lean();
    return models.map((model) => FeedDto.fromModel(model));
  }

  public async increaseCommentStat(feedId: string | ObjectId, num = 1): Promise<void> {
    await this.FeedModel.updateOne({ _id: feedId }, { $inc: { totalComment: num } });
  }

  private async _validatePayload(payload: FeedCreatePayload) {
    if (!FEED_TYPES.includes(payload.type)) {
      throw new InvalidFeedTypeException();
    }
  }

  public async populateFeedData(feeds: Array<FeedDocument | FeedDto>, user: UserDto): Promise<FeedDto[]> {
    const performerIds = uniq(
      feeds.map((f) => f.fromSourceId.toString())
    );
    const feedIds = feeds.map((f) => f._id);
    const pollIds = flattenDeep([feeds.map((f) => [f.pollIds])]);
    const fileIds = flattenDeep([feeds.map((f) => [f.fileIds])]);

    feeds.forEach((f) => {
      if (f.thumbnailId) fileIds.push(f.thumbnailId);
      if (f.teaserId) fileIds.push(f.teaserId);
    });
    const [performers, files, actions, subscriptions, transactions, polls, follows] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      fileIds.length ? this.fileService.findByIds(fileIds) : [],
      user && user._id ? this.reactionService.findByCreatedBy({
        objectIds: feedIds,
        createdBy: user._id
      }) : [],
      user && user._id ? this.subscriptionService.findSubscriptionList({
        userId: user._id,
        performerId: { $in: performerIds }
      }) : [],
      user && user._id ? this.tokenTransactionSearchService.findSuccessPaymentBySourceId(user._id, {
        targetIds: feedIds
      }) : [],
      pollIds.length ? this.PollModel.find({ _id: { $in: pollIds } }) : [],
      user && user._id ? this.followService.findByFollowerId(user._id, {
        followingIds: performerIds
      }) : []
    ]);

    return feeds.reduce(async (cb, f) => {
      const results = await cb;
      const feed = FeedDto.fromModel(f);
      const like = actions.find((l) => l.objectId.toString() === f._id.toString() && l.action === REACTION.LIKE);
      feed.isLiked = !!like;
      const bookmarked = actions.find((l) => l.objectId.toString() === f._id.toString() && l.action === REACTION.BOOKMARK);
      feed.isBookMarked = !!bookmarked;
      const subscription = subscriptions.find((s) => `${s.performerId}` === `${f.fromSourceId}`);
      feed.isSubscribed = subscription && moment().isBefore(subscription.expiredAt);
      feed.isBought = !!transactions.find((transaction) => `${transaction.targetId}` === `${f._id}`);
      feed.isFollowed = !!follows.find((fol) => `${fol.followingId}` === `${f.fromSourceId}`);
      if (feed.isSale && !feed.price) {
        feed.isBought = true;
      }
      const feedFileStringIds = (f.fileIds || []).map((fileId) => fileId.toString());
      const feedPollStringIds = (f.pollIds || []).map((pollId) => pollId.toString());
      feed.polls = polls.filter((p) => feedPollStringIds.includes(p._id.toString()));
      const feedFiles = files.filter((file) => feedFileStringIds.includes(file._id.toString()));
      if ((user && user._id && `${user._id}` === `${f.fromSourceId}`)
        || (user && user.roles && user.roles.includes('admin'))) {
        feed.isSubscribed = true;
        feed.isBought = true;
      }
      let canView = feed.isBought || (!feed.isSale && feed.isSubscribed) || (feed.isSale && !feed.price);
      if (feed.isSchedule && moment(feed.scheduleAt).isBefore(new Date())) {
        canView = false;
      }
      if (feedFiles.length) {
        await feed.setFiles(feedFiles, canView);
      }
      if (feed.thumbnailId) {
        const thumbnail = files.find((file) => file._id.toString() === feed.thumbnailId.toString());
        await feed.setThumbnail(thumbnail);
      }
      if (feed.teaserId) {
        const teaser = files.find((file) => file._id.toString() === feed.teaserId.toString());
        await feed.setTeaser(teaser);
      }
      const performer = performers.find((p) => p._id.toString() === f.fromSourceId.toString());
      if (performer) {
        feed.setPerformer(performer);
        // TODO - recheck me
        if (subscription && subscription.usedFreeSubscription) {
          feed.performer.isFreeSubscription = false;
        }
      }
      results.push(feed);
      return results;
    }, [] as any);
  }

  public async findOne(id: string, user: UserDto, countryCode: string): Promise<FeedDto> {
    const query = isObjectId(id) ? { _id: id } : { slug: id };
    const feed = await this.FeedModel.findOne(query);
    if (!feed) {
      throw new EntityNotFoundException();
    }
    // check block by country
    if (countryCode && user && !user?.isPerformer) {
      const isBlocked = await this.performerBlockService.checkBlockedCountryByIp(feed.fromSourceId, countryCode);
      if (isBlocked) {
        throw new HttpException('Your country has been blocked by this creator', 403);
      }
    }
    // check block by performer
    if (user && !user?.isPerformer) {
      const blocked = await this.performerBlockService.checkBlockedByPerformer(
        feed.fromSourceId,
        user._id
      );
      if (blocked) throw new HttpException('You has been blocked by this creator', 403);
    }

    const newFeeds = await this.populateFeedData([feed], user);
    return newFeeds[0];
  }

  public async create(payload: FeedCreatePayload, user: UserDto): Promise<FeedDto> {
    // TODO - recheck if we need this value
    await this._validatePayload(payload);

    const fromSourceId = user.roles && user.roles.includes('admin') && payload.fromSourceId ? payload.fromSourceId : user._id;
    const performer = await this.performerService.findById(fromSourceId);
    if (!performer) throw new EntityNotFoundException();
    const data: Record<string, any> = { ...payload };
    data.slug = `post-${new Date().getTime()}`;
    const slugCheck = await this.FeedModel.countDocuments({
      slug: data.slug
    });
    if (slugCheck) {
      data.slug = `${data.slug}${new Date().getTime()}`;
    }
    const feed = await this.FeedModel.create({
      ...data,
      fromSource: 'performer',
      fromSourceId
    });
    if (feed.fileIds && feed.fileIds.length) {
      const files = await this.fileService.findByIds(feed.fileIds);
      const newfileIds = [];
      await files.reduce(async (lp, file) => {
        await lp;
        if (!file.isVault) {
          await this.fileService.addRef((file._id), {
            itemId: feed._id,
            itemType: REF_TYPE.FEED
          });
          newfileIds.push(file._id);
          return Promise.resolve();
        }
        const type = file.mimeType.includes('image') ? 'feed-photo' : 'feed-video';
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').feedProtectedDir, type);
        newfileIds.push(newFile._id);
        return Promise.resolve();
      }, Promise.resolve());
      feed.fileIds = newfileIds;
    }
    if (feed.teaserId) {
      const file = await this.fileService.findById(feed.teaserId);
      await this.fileService.addRef((file._id), {
        itemId: feed._id,
        itemType: REF_TYPE.FEED
      });
      if (file.isVault) {
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').feedDir, 'feed-video');
        feed.teaserId = newFile._id;
      }
    }
    if (feed.thumbnailId) {
      const file = await this.fileService.findById(feed.thumbnailId);
      await this.fileService.addRef((file._id), {
        itemId: feed._id,
        itemType: REF_TYPE.FEED
      });
      if (file.isVault) {
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').feedDir, 'feed-photo');
        feed.thumbnailId = newFile._id;
      }
    }
    feed.teaserId && await this.fileService.addRef(feed.teaserId, {
      itemId: feed._id,
      itemType: REF_TYPE.FEED
    });
    feed.thumbnailId && await this.fileService.addRef(feed.thumbnailId, {
      itemId: feed._id,
      itemType: REF_TYPE.FEED
    });

    const dto = FeedDto.fromModel(feed);

    if (feed.status === STATUS.ACTIVE) {
      await this.queueEventService.publish(
        PERFORMER_FEED_CHANNEL,
        {
          channel: PERFORMER_FEED_CHANNEL,
          eventName: EVENT.CREATED,
          data: dto
        }
      );
    }
    // to get notification
    if (feed.type === FEED_TYPE.SCHEDULED_STREAMING) {
      await this.ScheduledStreamNotificationModel.create({
        feedId: feed._id,
        performerId: feed.fromSourceId,
        scheduledAt: feed.streamingScheduled,
        notified: false,
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }
    return dto;
  }

  public async searchSubscribedPerformerFeeds(req: FeedSearchRequest, user: UserDto, jwToken: string) {
    const query = {
      fromSource: FEED_SOURCE.PERFORMER,
      status: STATUS.ACTIVE
    } as any;

    const [subscriptions, follows] = await Promise.all([
      user ? this.subscriptionService.findSubscriptionList({
        userId: user._id,
        expiredAt: { $gt: new Date() }
      }) : [],
      user ? this.followService.findByFollowerId(user._id) : []
    ]);
    const subPerIds = subscriptions.map((s) => s.performerId);
    const folPerIds = follows.map((s) => s.followingId);
    const performerIds = uniq(subPerIds.concat(folPerIds));
    query.fromSourceId = { $in: performerIds };
    if ((user && user.isPerformer)) delete query.fromSourceId;
    if (req.q) {
      query.$or = [
        {
          text: { $regex: new RegExp(req.q, 'i') }
        }
      ];
    }
    if (req.type) {
      query.type = req.type;
    }
    if (req.orientation) {
      query.orientation = req.orientation;
    }
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort: any = {
      updatedAt: -1
    } as any;
    const [data, total] = await Promise.all([
      this.FeedModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.FeedModel.countDocuments(query)
    ]);
    // populate video, photo, etc...
    return {
      data: await this.populateFeedData(data, user),
      total
    };
  }

  public async updateFeed(id: string, user: UserDto, payload: FeedCreatePayload): Promise<any> {
    const feed = await this.FeedModel.findById(id);
    if (!feed || ((!user.roles || !user.roles.includes('admin')) && feed.fromSourceId.toString() !== user._id.toString())) throw new EntityNotFoundException();
    const data: Record<string, any> = { ...payload };
    data.updatedAt = new Date();
    if (!feed.slug) {
      data.slug = `post-${new Date().getTime()}`;
      const slugCheck = await this.FeedModel.countDocuments({
        slug: data.slug,
        _id: { $ne: feed._id }
      });
      if (slugCheck) {
        data.slug = `${data.slug}${new Date().getTime()}`;
      }
    }
    const oldStatus = feed.status;
    await this.FeedModel.updateOne({ _id: id }, data);
    const newFeed = await this.findById(id);
    if (payload.fileIds && payload.fileIds.length) {
      const ids = feed.fileIds.map((_id) => _id.toString());
      const newFileIds = payload.fileIds.filter((_id) => !ids.includes(_id));
      const deleteIds = feed.fileIds.filter((_id) => !payload.fileIds.includes(_id.toString()));
      await Promise.all(ids.map((fileId) => this.fileService.addRef(fileId, {
        itemId: feed._id,
        itemType: REF_TYPE.FEED
      })));
      // remove old files
      await Promise.all(deleteIds.map(async (_id) => {
        await this.fileService.removeRefItem(_id, {
          itemId: feed._id,
          itemType: REF_TYPE.FEED
        });
        await this.fileService.removeIfNotHaveRef(_id);
      }));
      // check && create file vault
      const files = await this.fileService.findByIds(newFileIds);
      let { fileIds } = newFeed;
      await files.reduce(async (lp, file) => {
        await lp;
        if (!file.isVault) {
          await this.fileService.addRef((file._id), {
            itemId: feed._id,
            itemType: REF_TYPE.FEED
          });
          return Promise.resolve();
        }
        const type = file.mimeType.includes('image') ? 'feed-photo' : 'feed-video';
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').feedProtectedDir, type);
        fileIds = fileIds.filter((fid) => `${fid}` !== `${file._id}`);
        fileIds.push(newFile._id);
        return Promise.resolve();
      }, Promise.resolve());
      newFeed.fileIds = uniq(fileIds);
    }
    if (newFeed.thumbnailId) {
      // remove old file
      if ((feed.thumbnailId && `${feed.thumbnailId}` !== `${data.thumbnailId}`) || (feed.thumbnailId && !data.thumbnailId)) {
        await this.fileService.remove(feed.thumbnailId);
      }
      // create new file if vault
      if ((feed.thumbnailId && `${feed.thumbnailId}` !== `${newFeed.thumbnailId}`)) {
        const file = await this.fileService.findById(newFeed.thumbnailId);
        await this.fileService.addRef((file._id), {
          itemId: newFeed._id,
          itemType: REF_TYPE.FEED
        });
        const type = 'feed-photo';
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').feedDir, type);
        newFeed.thumbnailId = newFile._id;
      }
    }

    if (newFeed.teaserId) {
      // remove old file
      if ((feed.teaserId && `${feed.teaserId}` !== `${newFeed.teaserId}`) || (feed.teaserId && !newFeed.teaserId)) {
        await this.fileService.remove(feed.teaserId);
      }
      // create new file if vault
      if ((feed.teaserId && `${feed.teaserId}` !== `${newFeed.teaserId}`)) {
        const file = await this.fileService.findById(newFeed.teaserId);
        await this.fileService.addRef((file._id), {
          itemId: newFeed._id,
          itemType: REF_TYPE.FEED
        });
        const type = 'feed-video';
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').feedDir, type);
        newFeed.teaserId = newFile._id;
      }
    }
    if (newFeed.type === FEED_TYPE.SCHEDULED_STREAMING) {
      await this.ScheduledStreamNotificationModel.updateOne({
        feedId: newFeed._id
      }, {
        performerId: newFeed.fromSourceId,
        notified: false,
        scheduledAt: feed.streamingScheduled,
        updatedAt: new Date()
      }, {
        upsert: true
      });
    }

    await this.queueEventService.publish(
      PERFORMER_FEED_CHANNEL,
      {
        channel: PERFORMER_FEED_CHANNEL,
        eventName: EVENT.UPDATED,
        data: {
          ...newFeed,
          status: newFeed.status,
          oldStatus
        }
      }
    );

    return { updated: true };
  }

  public async deleteFeed(id: string, user: UserDto) {
    if (!isObjectId(id)) throw new EntityNotFoundException();
    const feed = await this.findById(id);
    if (!feed) {
      throw new EntityNotFoundException();
    }
    if (user.roles && !user.roles.includes('admin') && `${user._id}` !== `${feed.fromSourceId}`) {
      throw new HttpException('You don\'t have permission to remove this post', 403);
    }
    await this.FeedModel.deleteOne({ _id: feed._id });
    const { fileIds } = feed;
    feed.thumbnailId && fileIds.push(feed.thumbnailId);
    feed.teaserId && fileIds.push(feed.teaserId);
    await this.queueEventService.publish(
      PERFORMER_FEED_CHANNEL,
      {
        eventName: EVENT.DELETED,
        data: { ...feed, user }
      }
    );
    fileIds.reduce(async (lp, fileId: Types.ObjectId) => {
      await lp;
      await this.fileService.removeRefItem(fileId, {
        itemId: feed._id,
        itemType: REF_TYPE.FEED
      });
      await this.fileService.removeIfNotHaveRef(fileId);
    }, Promise.resolve());
    return { success: true };
  }

  public async search(req: FeedSearchRequest, user: UserDto) {
    const query: FilterQuery<Feed> = {};

    if (!user.roles || !user.roles.includes('admin')) {
      query.fromSourceId = user._id;
    }

    if (user.roles && user.roles.includes('admin') && req.performerId) {
      query.fromSourceId = toObjectId(req.performerId);
    }

    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }

    if (req.type) {
      query.type = req.type;
    }

    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.text = { $regex: regexp };
    }

    const sort = {
      updatedAt: -1
    } as any;

    const [data, total] = await Promise.all([
      this.FeedModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.FeedModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    // populate video, photo, etc...
    return {
      data: await this.populateFeedData(data, user),
      total
    };
  }

  public async userSearchFeeds(req: FeedSearchRequest, user: UserDto, countryCode: string) {
    const query: FilterQuery<Feed> = {
      status: STATUS.ACTIVE
    };
    let excludedIds = [];
    // check block by country
    if (countryCode && user && !user.isPerformer) {
      const blocks = await this.performerBlockService.findByCountryCode(countryCode);
      excludedIds = blocks?.length > 0 ? blocks.map((b) => b.sourceId) : [];
    }
    // check performer block user
    if (user && !user.isPerformer && !req.performerId) {
      const blocks = await this.performerBlockService.getBlockedListByUserId(user._id);
      const performerIds = blocks?.length > 0 ? blocks.map((b) => b.sourceId) : [];
      excludedIds = [...excludedIds, ...performerIds];
    }
    if (excludedIds.length) {
      query.fromSourceId = { $nin: excludedIds };
    }

    if (req.isHome) {
      const [subscriptions, follows] = await Promise.all([
        user ? this.subscriptionService.findSubscriptionList({
          userId: user._id,
          expiredAt: { $gt: new Date() }
        }) : [],
        user ? this.followService.findByFollowerId(user._id) : []
      ]);
      const subPerIds = subscriptions.map((s) => `${s.performerId}`);
      const folPerIds = follows.map((s) => `${s.followingId}`);
      const performerIds = uniq([...subPerIds, ...folPerIds]).filter((id) => !excludedIds.toString().includes(id.toString()));

      query.fromSourceId = { $in: performerIds };
      if ((user && user.isPerformer)) delete query.fromSourceId;
    }

    if (req.performerId) {
      query.fromSourceId = toObjectId(req.performerId);
    }

    if (req.type) {
      query.type = req.type;
    }

    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.text = { $regex: regexp };
    }
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort = {
      createdAt: -1
    } as any;
    const [data, total] = await Promise.all([
      this.FeedModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.FeedModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    return {
      data: await this.populateFeedData(data, user),
      total
    };
  }

  public async userSearchWithUsername(id: string, req: FeedSearchRequest, user: UserDto, countryCode: string) {
    if (!id) {
      return {
        data: [],
        total: 0
      };
    }
    const performer = await this.performerService.findOne(isObjectId(id) ? {
      _id: id
    } : { username: id });
    if (!performer) {
      return {
        data: [],
        total: 0
      };
    }
    const query: FilterQuery<Feed> = {
      status: STATUS.ACTIVE,
      fromSourceId: performer._id
    };
    let excludedIds = [];
    // check block by country
    if (countryCode && user && !user.isPerformer) {
      const blocks = await this.performerBlockService.findByCountryCode(countryCode);
      excludedIds = blocks?.length > 0 ? blocks.map((b) => b.sourceId) : [];
    }
    // check performer block user
    if (user && !user.isPerformer && !req.performerId) {
      const blocks = await this.performerBlockService.getBlockedListByUserId(user._id);
      const performerIds = blocks?.length > 0 ? blocks.map((b) => b.sourceId) : [];
      excludedIds = [...excludedIds, ...performerIds];
    }
    if (excludedIds.length) {
      query.fromSourceId = { $nin: excludedIds };
    }

    if (req.isHome) {
      const [subscriptions, follows] = await Promise.all([
        user ? this.subscriptionService.findSubscriptionList({
          userId: user._id,
          expiredAt: { $gt: new Date() }
        }) : [],
        user ? this.followService.findByFollowerId(user._id) : []
      ]);
      const subPerIds = subscriptions.map((s) => `${s.performerId}`);
      const folPerIds = follows.map((s) => `${s.followingId}`);
      const performerIds = uniq([...subPerIds, ...folPerIds]).filter((_id) => !excludedIds.toString().includes(_id.toString()));

      query.fromSourceId = { $in: performerIds };
      if ((user && user.isPerformer)) delete query.fromSourceId;
    }

    if (req.performerId) {
      query.fromSourceId = toObjectId(req.performerId);
    }

    if (req.type) {
      query.type = req.type;
    }

    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.text = { $regex: regexp };
    }
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort = {
      createdAt: -1
    } as any;
    const [data, total] = await Promise.all([
      this.FeedModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.FeedModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    return {
      data: await this.populateFeedData(data, user),
      total
    };
  }

  public async createPoll(payload: PollCreatePayload, user: UserDto): Promise<PollDto> {
    const poll = new this.PollModel({
      ...payload,
      createdBy: user.roles && user.roles.includes('admin') && payload.performerId ? payload.performerId : user._id,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    await poll.save();
    return PollDto.fromModel(poll);
  }

  public async votePollFeed(pollId: string | ObjectId, user: UserDto): Promise<{ voted: boolean }> {
    const poll = await this.PollModel.findById(pollId);
    if (!poll || !poll.refId) {
      throw new EntityNotFoundException();
    }
    if (moment().isAfter(poll.expiredAt)) {
      throw new PollExpiredException();
    }
    const vote = await this.VoteModel.findOne({
      targetSource: POLL_TARGET_SOURCE.FEED,
      refId: poll.refId,
      fromSourceId: user._id
    });

    if (vote) {
      throw new AlreadyVotedException();
    }

    const newVote = await this.VoteModel.create({
      targetSource: POLL_TARGET_SOURCE.FEED,
      targetId: pollId,
      refId: poll.refId,
      fromSource: 'user',
      fromSourceId: user._id
    });
    await this.queueEventService.publish(
      VOTE_FEED_CHANNEL,
      {
        eventName: EVENT.CREATED,
        data: newVote
      }
    );

    return { voted: true };
  }

  public async totalPosts(): Promise<number> {
    return this.FeedModel.estimatedDocumentCount();
  }

  public async getVideoFileStatus(feedId: string, fileId: string, user: UserDto) {
    const feed = await this.FeedModel.findById(feedId);
    if (!feed) throw new EntityNotFoundException();
    const file = await this.fileService.findById(fileId);
    if (!file) throw new EntityNotFoundException();
    const [isSubscribed, isBought] = await Promise.all([
      user && user._id && this.subscriptionService.checkSubscribed(feed.fromSourceId, user._id),
      user && user._id && this.tokenTransactionService.checkBought(feed, user)
    ]);
    let canView = isBought || (!feed.isSale && isSubscribed) || (feed.isSale && !feed.price);
    if (feed.isSchedule && moment(feed.scheduleAt).isBefore(new Date())) {
      canView = false;
    }
    const dto = FileDto.fromModel(file);
    const data = await dto.toPublicResponse({ canView });
    return data;
  }

  public async deleteFileId(fileId) {
    const feeds = await this.FeedModel.find({ fileIds: fileId });
    if (feeds?.length) {
      await feeds.reduce(async (lp, feed: any) => {
        await lp;
        // eslint-disable-next-line no-param-reassign
        feed.fileIds = feed.fileIds.filter((id) => id.toString() !== fileId.toString());

        if (!feed.fileIds.length) {
          await this.FeedModel.deleteOne({ _id: feed._id });
        } else {
          await feed.save();
        }
      }, Promise.resolve());
    }
  }
}
