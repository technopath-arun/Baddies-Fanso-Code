import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { uniq } from 'lodash';
import { PageableData } from 'src/kernel';
import { PerformerService } from 'src/modules/performer/services';
import { FileService } from 'src/modules/file/services';
import { UserDto } from 'src/modules/user/dtos';
import { STATUS } from 'src/kernel/constants';
import { TokenTransactionSearchService } from 'src/modules/token-transaction/services';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { InjectModel } from '@nestjs/mongoose';
import { PhotoDto } from '../dtos';
import { PhotoSearchRequest } from '../payloads';
import { GalleryService } from './gallery.service';
import { Photo } from '../schemas';

@Injectable()
export class PhotoSearchService {
  constructor(
    @InjectModel(Photo.name) private readonly PhotoModel: Model<Photo>,
    @Inject(forwardRef(() => TokenTransactionSearchService))
    private readonly tokenTransactionSearchService: TokenTransactionSearchService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    private readonly galleryService: GalleryService,
    private readonly fileService: FileService
  ) { }

  public async adminSearch(req: PhotoSearchRequest): Promise<PageableData<PhotoDto>> {
    const query: FilterQuery<Photo> = {};
    if (req.performerId) query.performerId = req.performerId;
    if (req.status) query.status = req.status;
    if (req.q) query.title = { $regex: req.q };
    if (req.galleryId) query.galleryId = req.galleryId;
    let sort: Record<string, SortOrder> = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.PhotoModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.PhotoModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = data.map((d) => d.performerId);
    const galleryIds = data.map((d) => d.galleryId);
    const fileIds = data.map((d) => d.fileId);
    const [performers, galleries, files] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      galleryIds.length ? this.galleryService.findByIds(galleryIds) : [],
      fileIds.length ? this.fileService.findByIds(fileIds) : []
    ]);
    const photos = await data.reduce(async (cb, photo) => {
      const results = await cb;
      const dto = PhotoDto.fromModel(photo);
      const performer = performers.find((p) => p._id.toString() === photo.performerId.toString());
      dto.setPerformer(performer);

      if (photo.galleryId) {
        const gallery = galleries.find((p) => p._id.toString() === photo.galleryId.toString());
        dto.setGallery(gallery);
      }

      const file = files.find((f) => f._id.toString() === photo.fileId.toString());
      await dto.setPhoto(file, {
        canView: true
      });
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: photos,
      total
    };
  }

  public async performerSearch(req: PhotoSearchRequest, user: UserDto): Promise<PageableData<PhotoDto>> {
    const query: FilterQuery<Photo> = { performerId: user._id };
    if (req.galleryId) query.galleryId = req.galleryId;
    if (req.status) query.status = req.status;
    if (req.q) query.title = { $regex: req.q };
    const [data, total] = await Promise.all([
      this.PhotoModel
        .find(query)
        .lean()
        .sort('-createdAt')
        .limit(req.limit)
        .skip(req.offset),
      this.PhotoModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = data.map((d) => d.performerId);
    const fileIds = data.map((d) => d.fileId);
    const [performers, files] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      fileIds.length ? this.fileService.findByIds(fileIds) : []
    ]);
    const photos = await data.reduce(async (cb, photo) => {
      const results = await cb;
      const dto = PhotoDto.fromModel(photo);
      const performer = performers.find((p) => p._id.toString() === photo.performerId.toString());
      dto.setPerformer(performer);

      const file = files.find((f) => f._id.toString() === photo.fileId.toString());
      await dto.setPhoto(file, {
        canView: true
      });
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: photos,
      total
    };
  }

  public async searchPhotos(req: PhotoSearchRequest, user: UserDto) {
    const query: FilterQuery<Photo> = {};
    // consider DB index order
    if (req.galleryId) query.galleryId = req.galleryId;
    query.status = STATUS.ACTIVE;
    query.processing = false;
    const sort: Record<string, SortOrder> = { createdAt: -1 };
    const [data, total] = await Promise.all([
      this.PhotoModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.PhotoModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const fileIds = data.map((d) => d.fileId);
    const performerIds = uniq(data.map((v) => v.performerId));
    const galleryIds = data.filter((d) => d.galleryId).map((p) => p.galleryId);
    const [galleries, files, subscriptions, transactions] = await Promise.all([
      galleryIds.length ? this.galleryService.findByIds(galleryIds) : [],
      fileIds.length ? this.fileService.findByIds(fileIds) : [],
      user?._id ? this.subscriptionService.findSubscriptionList({
        userId: user._id,
        performerId: { $in: performerIds },
        expiredAt: { $gt: new Date() }
      }) : [],
      user?._id ? this.tokenTransactionSearchService.findSuccessPaymentBySourceId(user._id, {
        targetIds: galleryIds
      }) : []
    ]);
    const photos = await data.reduce(async (cb, photo) => {
      const results = await cb;
      const dto = PhotoDto.fromModel(photo);
      if (photo.galleryId) {
        const gallery = galleries.find(
          (p) => p._id.toString() === photo.galleryId.toString()
        );
        dto.setGallery(gallery);
      }
      const subscription = subscriptions.find((s) => `${s.performerId}` === `${photo.performerId}`);
      const bought = transactions.find((transaction) => `${transaction.targetId}` === `${photo.galleryId}`);
      const canView = (dto.gallery && !dto.gallery.isSale && !!subscription)
        || (dto.gallery && dto.gallery.isSale && !!bought)
        || (user && `${user._id}` === `${dto.performerId}`)
        || (user && user.roles && user.roles.includes('admin'));
      const file = files.find((f) => f._id.toString() === photo.fileId.toString());
      await dto.setPhoto(file, {
        canView
      });
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: photos,
      total
    };
  }
}
