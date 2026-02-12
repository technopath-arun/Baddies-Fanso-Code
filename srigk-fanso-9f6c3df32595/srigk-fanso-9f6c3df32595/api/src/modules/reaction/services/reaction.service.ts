import { Injectable, Inject, forwardRef } from '@nestjs/common';
import {
  Model, SortOrder, FilterQuery
} from 'mongoose';
import { PageableData, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import {
  VideoService, GalleryService, ProductService, VideoSearchService
} from 'src/modules/performer-assets/services';
import { FeedService } from 'src/modules/feed/services';
import { uniq } from 'lodash';
import {
  ProductDto
} from 'src/modules/performer-assets/dtos';
import { FileService } from 'src/modules/file/services';
import { FollowService } from 'src/modules/follow/services/follow.service';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import {
  ReactionCreatePayload, ReactionSearchRequestPayload
} from '../payloads';
import { UserDto } from '../../user/dtos';
import { ReactionDto } from '../dtos/reaction.dto';
import { UserService } from '../../user/services';
import { PerformerService } from '../../performer/services';
import { REACTION, REACTION_CHANNEL, REACTION_TYPE } from '../constants';
import { React } from '../schemas/reaction.schema';

@Injectable()
export class ReactionService {
  constructor(
    @InjectModel(React.name) private readonly ReactionModel: Model<React>,

    @Inject(forwardRef(() => FollowService))
    private readonly followService: FollowService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => GalleryService))
    private readonly galleryService: GalleryService,
    @Inject(forwardRef(() => ProductService))
    private readonly productService: ProductService,
    @Inject(forwardRef(() => VideoService))
    private readonly videoService: VideoService,
    @Inject(forwardRef(() => VideoSearchService))
    private readonly videoSearchService: VideoSearchService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => FeedService))
    private readonly feedService: FeedService,
    @Inject(forwardRef(() => FileService))
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService
  ) { }

  public async findOneByAction(options: {
    objectId: ObjectId;
    createdBy: ObjectId;
    action: string;
  }): Promise<ReactionDto> {
    const {
      objectId,
      action,
      createdBy
    } = options;
    // for search index, must put as index order
    const query: FilterQuery<React> = {
      objectId,
      action,
      createdBy
    };
    const model = await this.ReactionModel.findOne(query);
    return ReactionDto.fromModel(model);
  }

  public async findByCreatedBy(options: {
    objectId?: ObjectId;
    objectIds?: ObjectId[];
    createdBy: ObjectId;
    action?: string;
  }): Promise<ReactionDto[]> {
    const {
      objectId = undefined,
      objectIds = undefined,
      action = undefined,
      createdBy
    } = options;
    // for search index, must put as index order
    const query: FilterQuery<React> = {
      objectId,
      action,
      createdBy
    };
    if (typeof action === 'undefined') delete query.action;
    if (typeof objectId === 'undefined') delete query.objectId;
    if (objectIds) query.objectId = { $in: objectIds };

    const models = await this.ReactionModel.find(query).lean();
    return models.map((model) => ReactionDto.fromModel(model));
  }

  public async create(
    data: ReactionCreatePayload,
    user: UserDto
  ): Promise<ReactionDto> {
    const reaction: FilterQuery<React> = { ...data };
    const existReact = await this.ReactionModel.findOne({
      objectId: reaction.objectId,
      action: reaction.action,
      createdBy: user._id
    });
    if (existReact) {
      return ReactionDto.fromModel(existReact);
    }
    reaction.createdBy = user._id;
    reaction.createdAt = new Date();
    reaction.updatedAt = new Date();
    const newreaction = await this.ReactionModel.create(reaction);

    const dto = ReactionDto.fromModel(newreaction);
    await this.queueEventService.publish(
      REACTION_CHANNEL,
      {
        eventName: EVENT.CREATED,
        data: dto
      }
    );
    return dto;
  }

  public async remove(payload: ReactionCreatePayload, user: UserDto): Promise<boolean> {
    const reaction = await this.ReactionModel.findOne({
      objectId: payload.objectId,
      action: payload.action,
      createdBy: user._id
    });
    if (!reaction) {
      return false;
    }
    await this.ReactionModel.deleteOne({ _id: reaction._id });
    await this.queueEventService.publish(REACTION_CHANNEL, {
      eventName: EVENT.DELETED,
      data: ReactionDto.fromModel(reaction)
    });
    return true;
  }

  public async search(
    req: ReactionSearchRequestPayload
  ): Promise<PageableData<ReactionDto>> {
    const query: FilterQuery<React> = {};
    if (req.objectId) {
      query.objectId = req.objectId;
    }
    const sort: Record<string, SortOrder> = {
      createdAt: -1
    };
    const [data, total] = await Promise.all([
      this.ReactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.ReactionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const UIds = data.map((d) => d.createdBy);
    const [users, performers] = await Promise.all([
      UIds.length ? this.userService.findByIds(UIds) : [],
      UIds.length ? this.performerService.findByIds(UIds) : []
    ]);
    const reactions = data.map((model) => {
      const dto = ReactionDto.fromModel(model);

      const performer = performers.find(
        (p) => p._id.toString() === model.createdBy.toString()
      );
      const user = users.find(
        (u) => u._id.toString() === model.createdBy.toString()
      );
      dto.setCreator(performer || user);
      return dto;
    });
    return {
      data: reactions,
      total
    };
  }

  public async getListProduct(req: ReactionSearchRequestPayload, user: UserDto): Promise<PageableData<ReactionDto>> {
    const query = {
      objectType: REACTION_TYPE.PRODUCT,
      action: REACTION.BOOKMARK,
      createdBy: user._id
    } as any;
    if (req.createdBy) query.createdBy = req.createdBy;
    if (req.action) query.action = req.action;

    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'createdAt']: req.sort === 'desc' ? -1 : 1
    };
    const [items, total] = await Promise.all([
      this.ReactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.ReactionModel.countDocuments(query)
    ]);

    if (!items.length) {
      return {
        data: [],
        total
      };
    }

    const productIds = uniq(items.map((i) => i.objectId));
    const products = productIds.length > 0 ? await this.productService.findByIds(productIds) : [];
    const fileIds = products.map((p) => p.imageId);
    const images = fileIds.length ? await this.fileService.findByIds(fileIds) : [];

    const reactions = await Promise.all(items.map(async (item) => {
      const dto = ReactionDto.fromModel(item);
      const product = products.find((p) => `${p._id}` === `${item.objectId}`);
      if (product) {
        const p = ProductDto.fromModel(product);
        const image = images.find((f) => f._id.toString() === p.imageId.toString());
        await p.setImage(image);
        dto.setObjectInfo(p);
      }
      return dto;
    }));

    return {
      data: reactions,
      total
    };
  }

  public async getListVideo(req: ReactionSearchRequestPayload, user: UserDto): Promise<PageableData<ReactionDto>> {
    const query = {
      objectType: REACTION_TYPE.VIDEO,
      action: REACTION.BOOKMARK,
      createdBy: user._id
    } as any;
    if (req.createdBy) query.createdBy = req.createdBy;
    if (req.action) query.action = req.action;

    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'createdAt']: req.sort === 'desc' ? -1 : 1
    } as any;
    const [items, total] = await Promise.all([
      this.ReactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.ReactionModel.countDocuments(query)
    ]);

    if (!items.length) {
      return {
        data: [],
        total
      };
    }

    const videoIds = uniq(items.map((i) => i.objectId));
    const videos = videoIds.length > 0 ? await this.videoService.findByIds(videoIds) : [];
    const mapVideos = await this.videoSearchService.mapArrayInfo(videos, user);
    const reactions = items.map((r) => {
      const dto = ReactionDto.fromModel(r);
      const video = mapVideos.find((v) => `${v._id}` === `${r.objectId}`);
      dto.setObjectInfo(video);
      return dto;
    });

    return {
      data: reactions,
      total
    };
  }

  public async getListGallery(req: ReactionSearchRequestPayload, user: UserDto): Promise<PageableData<ReactionDto>> {
    const query = {
      objectType: REACTION_TYPE.GALLERY,
      action: REACTION.BOOKMARK,
      createdBy: user._id
    } as any;
    if (req.createdBy) query.createdBy = req.createdBy;
    if (req.action) query.action = req.action;

    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'createdAt']: req.sort === 'desc' ? -1 : 1
    } as any;
    const [items, total] = await Promise.all([
      this.ReactionModel
        .find(query)
        .sort(sort)
        .lean()
        .limit(req.limit)
        .skip(req.offset),
      this.ReactionModel.countDocuments(query)
    ]);

    if (!items.length) {
      return {
        data: [],
        total
      };
    }

    const galleryIds = uniq(items.map((i) => i.objectId));
    const galleries = galleryIds.length > 0 ? await this.galleryService.findByIds(galleryIds) : [];
    const mapGalleries = await this.galleryService.mapArrayInfo(galleries, user);
    const reactions = items.map((r) => {
      const dto = ReactionDto.fromModel(r);
      const gallery = mapGalleries.find((p) => `${p._id}` === `${dto.objectId}`);
      dto.setObjectInfo(gallery);
      return dto;
    });

    return {
      data: reactions,
      total
    };
  }

  public async getListPerformer(req: ReactionSearchRequestPayload, user: UserDto): Promise<PageableData<ReactionDto>> {
    const query: FilterQuery<React> = {
      objectType: REACTION_TYPE.PERFORMER,
      action: REACTION.BOOKMARK,
      createdBy: user._id
    };
    if (req.createdBy) query.createdBy = req.createdBy;
    if (req.action) query.action = req.action;

    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'createdAt']: req.sort === 'desc' ? -1 : 1
    };
    const [items, total] = await Promise.all([
      this.ReactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.ReactionModel.countDocuments(query)
    ]);

    if (!items.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = uniq(items.map((i) => i.objectId));
    const [performers, follows] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      performerIds.length ? this.followService.findByFollowerId(user._id, {
        followingIds: performerIds
      }) : []
    ]);
    const reactions = items.map((item) => {
      const dto = ReactionDto.fromModel(item);
      const performer = performers.find((p) => `${p._id}` === `${item.objectId}`);
      const followed = follows.find((f) => `${f.followingId}` === `${item.objectId}`);
      performer.isFollowed = !!followed;

      dto.setObjectInfo(performer);
      return dto;
    });

    return {
      data: reactions,
      total
    };
  }

  public async getListFeeds(req: ReactionSearchRequestPayload, user: UserDto): Promise<PageableData<ReactionDto>> {
    const query: Record<string, any> = {
      objectType: REACTION_TYPE.FEED,
      action: REACTION.BOOKMARK,
      createdBy: user._id
    };
    if (req.createdBy) query.createdBy = req.createdBy;
    if (req.action) query.action = req.action;
    if (req.objectType) {
      query.objectType = req.objectType;
    }

    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'createdAt']: req.sort === 'desc' ? -1 : 1
    } as any;
    const [items, total] = await Promise.all([
      this.ReactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.ReactionModel.countDocuments(query)
    ]);

    if (!items.length) {
      return {
        data: [],
        total
      };
    }

    const feedIds = uniq(items.map((i) => i.objectId));
    const feeds = await this.feedService.findByIds(feedIds);
    const mapFeeds = await this.feedService.populateFeedData(feeds, user);
    const reactions = items.map((item) => {
      const dto = ReactionDto.fromModel(item);
      const feed = mapFeeds.find((p) => `${p._id}` === `${item.objectId}`);

      dto.setObjectInfo(feed);
      return dto;
    });

    return {
      data: reactions,
      total
    };
  }

  public async checkExisting(objectId: string | ObjectId, userId: string | ObjectId, action: string) {
    return this.ReactionModel.countDocuments({
      objectId,
      action,
      createdBy: userId
    });
  }
}
