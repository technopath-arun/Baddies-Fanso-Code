import {
  Injectable, Inject, forwardRef, HttpException
} from '@nestjs/common';
import {
  FilterQuery, Model, SortOrder,
  Types
} from 'mongoose';
import {
  EntityNotFoundException,
  PageableData,
  QueueMessageService,
  StringHelper
} from 'src/kernel';
import { PerformerService } from 'src/modules/performer/services';
import { ReactionService } from 'src/modules/reaction/services/reaction.service';
import { merge } from 'lodash';
import { FileService } from 'src/modules/file/services';
import { REACTION } from 'src/modules/reaction/constants';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { TokenTransactionSearchService, TokenTransactionService } from 'src/modules/token-transaction/services';
import { UserDto } from 'src/modules/user/dtos';
import { EVENT, STATUS } from 'src/kernel/constants';
import { isObjectId } from 'src/kernel/helpers/string.helper';
import * as moment from 'moment';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { PerformerBlockService } from 'src/modules/block/services';
import { GalleryUpdatePayload } from '../payloads/gallery-update.payload';
import { GalleryDto } from '../dtos';
import { GalleryCreatePayload, GallerySearchRequest } from '../payloads';
import { PhotoService } from './photo.service';
import { DELETED_ASSETS_CHANNEL } from '../constants';
import { Gallery, Photo } from '../schemas';

@Injectable()
export class GalleryService {
  constructor(
    @InjectModel(Gallery.name) private readonly GalleryModel: Model<Gallery>,
    @InjectModel(Photo.name) private readonly PhotoModel: Model<Photo>,

    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => ReactionService))
    private readonly reactionService: ReactionService,
    @Inject(forwardRef(() => PhotoService))
    private readonly photoService: PhotoService,
    @Inject(forwardRef(() => TokenTransactionService))
    private readonly tokenTransactionService: TokenTransactionService,
    @Inject(forwardRef(() => TokenTransactionSearchService))
    private readonly tokenTransactionSearchService: TokenTransactionSearchService,
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService,
    private readonly performerBlockService: PerformerBlockService
  ) { }

  public async findAllByPerformerId(performerId: string | ObjectId, options: {
    limit: number;
    offset: number;
    sortBy?: string;
  }): Promise<GalleryDto[]> {
    const {
      limit,
      offset,
      sortBy = 'createdAt'
    } = options;
    const models = await this.GalleryModel.find({ performerId }).limit(limit).skip(offset).sort({
      [sortBy]: 'asc'
    });
    return models.map((model) => GalleryDto.fromModel(model));
  }

  public async create(
    payload: GalleryCreatePayload,
    creator?: UserDto
  ): Promise<GalleryDto> {
    if (payload.performerId) {
      const performer = await this.performerService.findById(
        payload.performerId
      );
      if (!performer) {
        throw new EntityNotFoundException('Performer not found!');
      }
    }

    const model = new this.GalleryModel(payload);
    model.slug = StringHelper.createAlias(payload.title);
    const slugCheck = await this.GalleryModel.countDocuments({
      slug: model.slug
    });
    if (slugCheck) {
      model.slug = `${model.slug}-${StringHelper.randomString(8)}`;
    }
    model.createdAt = new Date();
    model.updatedAt = new Date();
    if (creator) {
      if (!model.performerId) {
        model.performerId = creator._id;
      }
    }

    await model.save();
    return GalleryDto.fromModel(model);
  }

  public async update(
    id: string,
    payload: GalleryUpdatePayload
  ): Promise<GalleryDto> {
    const gallery = await this.GalleryModel.findById(id);
    if (!gallery) {
      throw new EntityNotFoundException('Gallery not found!');
    }
    let { slug } = gallery;
    if (payload.title !== gallery.title) {
      slug = StringHelper.createAlias(payload.title);
      const slugCheck = await this.GalleryModel.countDocuments({
        slug,
        _id: { $ne: gallery._id }
      });
      if (slugCheck) {
        slug = `${slug}-${new Date().getTime()}`;
      }
    }
    merge(gallery, payload);
    gallery.updatedAt = new Date();
    gallery.slug = slug;
    await gallery.save();
    return GalleryDto.fromModel(gallery);
  }

  // public async find(query) {
  //   return this.GalleryModel.find(query);
  // }

  public async findByIds(ids: string[] | ObjectId[]): Promise<GalleryDto[]> {
    if (!ids.length) return [];
    const galleries = await this.GalleryModel.find({
      _id: {
        $in: ids
      }
    });

    return galleries.map((g) => GalleryDto.fromModel(g));
  }

  public async findById(id: string | ObjectId): Promise<GalleryDto> {
    const gallery = await this.GalleryModel.findOne({ _id: id });
    if (!gallery) {
      throw new EntityNotFoundException();
    }
    return GalleryDto.fromModel(gallery);
  }

  public async mapArrayInfo(data, user: UserDto) {
    const performerIds = data.map((d) => d.performerId);
    const coverPhotoIds = data.map((d) => d.coverPhotoId);
    const galleryIds = data.map((d) => d._id);

    const [performers, coverPhotos, reactions, subscriptions, transactions] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      coverPhotoIds.length
        ? this.PhotoModel
          .find({ _id: { $in: coverPhotoIds } })
          .lean()
          .exec()
        : [],
      user?._id ? this.reactionService.findByCreatedBy({
        objectIds: galleryIds, createdBy: user._id
      }) : [],
      user?._id ? this.subscriptionService.findSubscriptionList({
        userId: user._id, performerId: { $in: performerIds }, expiredAt: { $gt: new Date() }
      }) : [],
      user?._id ? this.tokenTransactionSearchService.findSuccessPaymentBySourceId(user._id, {
        targetIds: galleryIds
      }) : []
    ]);
    const fileIds = coverPhotos.map((c) => c.fileId);
    const files = await this.fileService.findByIds(fileIds);
    const galleries = await data.reduce(async (cb, g) => {
      const results = await cb;
      const dto = GalleryDto.fromModel(g);
      const performer = performers.find((p) => p._id.toString() === g.performerId.toString());
      dto.setPerformer(performer);
      const bookmarked = reactions.find((l) => l.objectId.toString() === g._id.toString() && l.action === REACTION.BOOKMARK);
      dto.setIsBookMarked(!!bookmarked);
      if (g.coverPhotoId) {
        const coverPhoto = coverPhotos.find(
          (c) => c._id.toString() === g.coverPhotoId.toString()
        );
        if (coverPhoto) {
          const file = files.find((f) => f._id.toString() === coverPhoto.fileId.toString());
          await dto.setCoverPhoto(file, {
            canView: true
          });
        }
      }
      const subscribeCheck = subscriptions.find((s) => `${s.performerId}` === `${g.performerId}`);
      const isSubscribed = !user ? false : !!((subscribeCheck || (`${user._id}` === `${g.performerId}`) || (user.roles && user.roles.includes('admin'))));
      const bought = transactions.find((transaction) => `${transaction.targetId}` === `${g._id}`);
      const isBought = !user ? false : !!((bought || (`${user._id}` === `${g.performerId}`) || (user.roles && user.roles.includes('admin'))));

      dto.setIsBought(isBought);
      dto.setIsSubscribed(isSubscribed);
      results.push(dto);
      return results;
    }, []);
    return galleries;
  }

  public async details(id: string, user: UserDto, countryCode: string) {
    const query = isObjectId(id) ? { _id: id } : { slug: id };
    const gallery = await this.GalleryModel.findOne(query as any);
    if (!gallery) {
      throw new EntityNotFoundException();
    }
    if (countryCode && user && !user?.isPerformer) {
      const isBlocked = await this.performerBlockService.checkBlockedCountryByIp(gallery.performerId, countryCode);
      if (isBlocked) {
        throw new HttpException('Your country has been blocked by this creator', 403);
      }
    }
    // check block by performer
    if (user && !user?.isPerformer) {
      const blocked = await this.performerBlockService.checkBlockedByPerformer(
        gallery.performerId,
        user._id
      );
      if (blocked) throw new HttpException('You has been blocked by this creator', 403);
    }
    const dto = GalleryDto.fromModel(gallery);
    if (gallery.performerId) {
      const performer = await this.performerService.findById(
        gallery.performerId
      );
      dto.setPerformer(performer);
    }
    const bookmark = user && await this.reactionService.checkExisting(dto._id, user._id, REACTION.BOOKMARK);
    dto.setIsBookMarked(!!bookmark);
    const subscription = user && await this.subscriptionService.findByPerformerIdAndUserId(dto.performerId, user._id);
    dto.setIsSubscribed(!!(subscription && moment().isBefore(subscription.expiredAt)));
    const isBought = user && await this.tokenTransactionService.checkBought(gallery, user);
    dto.setIsBought(!!isBought);
    if ((user && user.roles && user.roles.includes('admin')) || (`${user?._id}` === `${gallery?.performerId}`)) {
      dto.setIsBought(true);
      dto.setIsSubscribed(true);
    }
    // TODO - should recheck this
    if (subscription && subscription.usedFreeSubscription) {
      dto.performer.isFreeSubscription = false;
    }

    if (gallery.coverPhotoId) {
      const coverPhoto = await this.PhotoModel.findById(
        gallery.coverPhotoId
      );
      if (coverPhoto) {
        const file = await this.fileService.findById(coverPhoto.fileId);
        await dto.setCoverPhoto(file, {
          canView: dto.canView()
        });
      }
    }

    if (`${user?._id}` !== `${gallery?.performerId}`) {
      await this.GalleryModel.updateOne({ _id: gallery._id }, { $inc: { 'stats.views': 1 } });
    }
    return dto;
  }

  public async updatePhotoStats(id: Types.ObjectId, num = 1) {
    return this.GalleryModel.findOneAndUpdate(
      { _id: id },
      {
        $inc: { numOfItems: num }
      }
    );
  }

  public async updateNumberItems(id: Types.ObjectId | string, numOfItems = 1) {
    return this.GalleryModel.updateOne(
      { _id: id },
      {
        numOfItems
      }
    );
  }

  public async downloadZipPhotos(galleryId: string, user: UserDto) {
    const gallery = await this.GalleryModel.findOne({ _id: galleryId });
    if (!gallery) {
      throw new EntityNotFoundException();
    }
    if (!gallery.isSale) {
      const isSubscribed = await this.subscriptionService.checkSubscribed(gallery.performerId, user._id);
      if (!isSubscribed) throw new HttpException('Please subscribe model before downloading', 403);
    }
    if (gallery.isSale) {
      const isBought = await this.tokenTransactionService.checkBought(gallery, user);
      if (!isBought) throw new HttpException('Please unlock gallery before downloading', 403);
    }
    const photos = await this.PhotoModel.find({ galleryId });
    const fileIds = photos.map((d) => d.fileId);
    const files = await this.fileService.findByIds(fileIds);
    return files.map((f) => ({ path: f.getUrl(), name: f.name }));
  }

  public async adminSearch(
    req: GallerySearchRequest
  ): Promise<PageableData<GalleryDto>> {
    const query: FilterQuery<Gallery> = {};
    if (req.performerId) query.performerId = req.performerId;
    if (req.status) query.status = req.status;
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gt: moment(req.fromDate).startOf('day').toDate(),
        $lt: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          title: { $regex: regexp }
        }
      ];
    }
    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.GalleryModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.GalleryModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = data.map((d) => d.performerId);
    const coverPhotoIds = data.map((d) => d.coverPhotoId);

    const [performers, coverPhotos] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      coverPhotoIds.length ? this.PhotoModel.find({ _id: { $in: coverPhotoIds } }).lean() : []
    ]);
    const fileIds = coverPhotos.map((c) => c.fileId);
    const files = await this.fileService.findByIds(fileIds);

    const galleries = await data.reduce(async (cb, g) => {
      const results = await cb;
      const dto = GalleryDto.fromModel(g);
      const performer = performers.find(
        (p) => p._id.toString() === g.performerId.toString()
      );
      dto.setPerformer(performer);
      if (g.coverPhotoId) {
        const coverPhoto = coverPhotos.find(
          (c) => c._id.toString() === g.coverPhotoId.toString()
        );
        const file = coverPhoto && files.find((f) => f._id.toString() === coverPhoto.fileId.toString());
        file && await dto.setCoverPhoto(file);
      }
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: galleries,
      total
    };
  }

  public async performerSearch(
    req: GallerySearchRequest,
    user: UserDto
  ): Promise<PageableData<GalleryDto>> {
    const query: FilterQuery<Gallery> = { performerId: user._id };
    // order should be support for DB index
    if (req.status) query.status = req.status;
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gt: moment(req.fromDate).startOf('day').toDate(),
        $lt: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          title: { $regex: regexp }
        }
      ];
    }

    let sort: Record<string, SortOrder> = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.GalleryModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.GalleryModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    return {
      data: await this.mapArrayInfo(data, user),
      total
    };
  }

  public async userSearch(
    req: GallerySearchRequest,
    user: UserDto
  ): Promise<PageableData<GalleryDto>> {
    const query: FilterQuery<Gallery> = {};
    if (req.performerId) query.performerId = req.performerId;

    query.status = STATUS.ACTIVE;
    query.numOfItems = { $gt: 0 };
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gt: moment(req.fromDate).startOf('day').toDate(),
        $lt: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.excludedId) {
      query._id = { $ne: req.excludedId };
    }

    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          title: { $regex: regexp }
        }
      ];
    }
    let sort: Record<string, SortOrder> = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.GalleryModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.GalleryModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const galleries = await this.mapArrayInfo(data, user);
    return {
      data: galleries,
      total
    };
  }

  public async updateCover(
    galleryId: string | ObjectId,
    photoId: ObjectId
  ): Promise<boolean> {
    await this.GalleryModel.updateOne(
      { _id: galleryId },
      {
        coverPhotoId: photoId
      }
    );
    return true;
  }

  public async delete(id: string | ObjectId) {
    const gallery = await this.GalleryModel.findById(id);
    if (!gallery) {
      throw new EntityNotFoundException();
    }
    await this.GalleryModel.deleteOne({ _id: gallery._id });
    await this.photoService.deleteByGallery(gallery._id);
    await this.queueEventService.publish(
      DELETED_ASSETS_CHANNEL, // TODO - recheck channel name
      {
        eventName: EVENT.DELETED,
        data: GalleryDto.fromModel(gallery)
      }
    );
    return true;
  }

  public async increaseTotalPhotoItems(id: ObjectId, num = 1): Promise<void> {
    await this.GalleryModel.findOneAndUpdate(
      { _id: id },
      {
        $inc: { numOfItems: num }
      }
    );
  }

  public async increaseCommentStats(id: string | ObjectId, num = 1) {
    await this.GalleryModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.comments': num }
      }
    );
  }

  public async increaseLikeStats(id: string | ObjectId, num = 1) {
    await this.GalleryModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.likes': num }
      }
    );
  }

  public async increaseBookmarkStats(id: string | ObjectId, num = 1) {
    await this.GalleryModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.bookmarks': num }
      }
    );
  }

  public async totalGalleries(): Promise<number> {
    return this.GalleryModel.estimatedDocumentCount();
  }
}
