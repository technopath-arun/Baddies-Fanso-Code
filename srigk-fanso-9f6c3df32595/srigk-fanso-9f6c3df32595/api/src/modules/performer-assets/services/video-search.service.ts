import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { PageableData } from 'src/kernel';
import { TokenTransactionSearchService } from 'src/modules/token-transaction/services';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { PerformerService } from 'src/modules/performer/services';
import { FileService } from 'src/modules/file/services';
import { UserDto } from 'src/modules/user/dtos';
import { STATUS } from 'src/kernel/constants';
import { uniq } from 'lodash';
import * as moment from 'moment';
import { InjectModel } from '@nestjs/mongoose';
import { VideoDto } from '../dtos';
import { VideoSearchRequest } from '../payloads';
import { Video } from '../schemas';

@Injectable()
export class VideoSearchService {
  constructor(
    @InjectModel(Video.name) private readonly PerformerVideoModel: Model<Video>,
    @Inject(forwardRef(() => TokenTransactionSearchService))
    private readonly tokenTransactionSearchService: TokenTransactionSearchService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    private readonly fileService: FileService
  ) { }

  public async adminSearch(req: VideoSearchRequest): Promise<PageableData<VideoDto>> {
    const query: FilterQuery<Video> = {};
    if (req.performerId) query.performerId = req.performerId;
    if (req.status) query.status = req.status;
    if (typeof req.isSale === 'boolean') query.isSale = req.isSale;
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
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gt: moment(req.fromDate).startOf('day').toDate(),
        $lt: moment(req.toDate).endOf('day').toDate()
      };
    }
    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.PerformerVideoModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.PerformerVideoModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = data.map((d) => d.performerId);
    const fileIds = [];
    data.forEach((v) => {
      v.thumbnailId && fileIds.push(v.thumbnailId);
      v.fileId && fileIds.push(v.fileId);
      v.teaserId && fileIds.push(v.teaserId);
    });

    const [performers, files] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      fileIds.length ? this.fileService.findByIds(fileIds) : []
    ]);

    const videos = await data.reduce(async (cb, v) => {
      const results = await cb;
      const dto = VideoDto.fromModel(v);
      const performer = performers.find((p) => p._id.toString() === v.performerId.toString());
      dto.setPerformer(performer);

      if (v.thumbnailId) {
        const thumbnail = files.find((f) => f._id.toString() === v.thumbnailId.toString());
        dto.setThumbnail(thumbnail);
      }
      if (v.fileId) {
        const video = files.find((f) => f._id.toString() === v.fileId.toString());
        await dto.setVideo(video);
      }
      if (v.teaserId) {
        const teaser = files.find((f) => f._id.toString() === v.teaserId.toString());
        await dto.setTeaser(teaser);
      }
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: videos,
      total
    };
  }

  public async performerSearch(req: VideoSearchRequest, performer: UserDto): Promise<PageableData<VideoDto>> {
    const query: FilterQuery<Video> = {
      performerId: performer._id
    };
    if (req.status) query.status = req.status;
    if (typeof req.isSale === 'boolean') query.isSale = req.isSale;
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
      this.PerformerVideoModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.PerformerVideoModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const fileIds = [];
    data.forEach((v) => {
      v.thumbnailId && fileIds.push(v.thumbnailId);
      v.fileId && fileIds.push(v.fileId);
      v.teaserId && fileIds.push(v.teaserId);
    });

    const [files] = await Promise.all([
      fileIds.length ? this.fileService.findByIds(fileIds) : []
    ]);

    const videos = await data.reduce(async (cb, v) => {
      const results = await cb;
      const dto = VideoDto.fromModel(v);
      if (v.thumbnailId) {
        const thumbnail = files.find((f) => f._id.toString() === v.thumbnailId.toString());
        await dto.setThumbnail(thumbnail);
      }
      if (v.teaserId) {
        const teaser = files.find((f) => f._id.toString() === v.teaserId.toString());
        await dto.setTeaser(teaser);
      }
      if (v.fileId) {
        const video = files.find((f) => f._id.toString() === v.fileId.toString());
        await dto.setVideo(video);
      }

      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: videos,
      total
    };
  }

  public async userSearch(req: VideoSearchRequest, user: UserDto): Promise<PageableData<VideoDto>> {
    const query: FilterQuery<Video> = {};
    query.status = STATUS.ACTIVE;
    if (req.performerId) query.performerId = req.performerId;
    if (typeof req.isSale === 'boolean') query.isSale = req.isSale;
    if (req.excludedId) query._id = { $ne: req.excludedId };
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

    let sort: Record<string, SortOrder> = {
      createdAt: -1
    };
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.PerformerVideoModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.PerformerVideoModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const videos = await this.mapArrayInfo(data, user);
    return {
      data: videos,
      total
    };
  }

  public async mapArrayInfo(data, user: UserDto) {
    const fileIds = [];
    data.forEach((v) => {
      v.thumbnailId && fileIds.push(v.thumbnailId);
      v.fileId && fileIds.push(v.fileId);
      v.teaserId && fileIds.push(v.teaserId);
    });
    const performerIds = uniq(data.map((d) => d.performerId));
    const videoIds = data.map((d) => d._id);
    const [files, subscriptions, transactions] = await Promise.all([
      fileIds.length ? this.fileService.findByIds(fileIds) : [],
      user?._id ? this.subscriptionService.findSubscriptionList({
        userId: user._id,
        performerId: { $in: performerIds },
        expiredAt: { $gt: new Date() }
      }) : [],
      user?._id ? this.tokenTransactionSearchService.findSuccessPaymentBySourceId(user._id, {
        targetIds: videoIds
      }) : []
    ]);
    const videos = await data.reduce(async (cb, v) => {
      const results = await cb;
      const dto = VideoDto.fromModel(v);
      if (v.thumbnailId) {
        const thumbnail = files.find((f) => f._id.toString() === v.thumbnailId.toString());
        dto.setThumbnail(thumbnail);
      }
      if (v.teaserId) {
        const teaser = files.find((f) => f._id.toString() === v.teaserId.toString());
        await dto.setTeaser(teaser);
      }
      if (v.fileId) {
        const video = files.find((f) => f._id.toString() === v.fileId.toString());
        await dto.setVideo(video);
      }
      const isSubscribed = subscriptions.find((s) => `${s.performerId}` === `${v?.performerId}`);
      dto.setIsSubscribed(
        !user ? false : !!((isSubscribed || (`${user._id}` === `${v.performerId}`) || (user.roles && user.roles.includes('admin'))))
      );
      const bought = transactions.find((transaction) => `${transaction.targetId}` === `${v._id}`);
      dto.setIsBought(
        !user ? false : !!((bought || (`${user._id}` === `${v.performerId}`) || (user.roles && user.roles.includes('admin'))))
      );
      results.push(dto);
      return results;
    }, [] as any);
    return videos;
  }
}
