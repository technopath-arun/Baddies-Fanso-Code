import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { PageableData } from 'src/kernel/common';
import * as moment from 'moment';
import { FollowService } from 'src/modules/follow/services/follow.service';
import { UserDto } from 'src/modules/user/dtos';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { uniqBy } from 'lodash';
import { PerformerDto } from '../dtos';
import { PerformerSearchPayload } from '../payloads';
import { PERFORMER_STATUSES } from '../constants';
import { Performer, PerformerDocument } from '../schemas';

@Injectable()
export class PerformerSearchService {
  constructor(
    @InjectModel(Performer.name)
    private readonly PerformerModel: Model<PerformerDocument>,
    @Inject(forwardRef(() => FollowService))
    private readonly followService: FollowService
  ) { }

  public async adminSearch(
    req: PerformerSearchPayload
  ): Promise<PageableData<Partial<PerformerDto>>> {
    const query = {} as any;
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      const searchValue = { $regex: regexp };
      query.$or = [
        { name: searchValue },
        { username: searchValue }
      ];
    }
    if (req.performerIds) {
      query._id = { $in: req.performerIds };
    }
    ['hair', 'pubicHair', 'ethnicity', 'country', 'bodyType', 'gender', 'status',
      'height', 'weight', 'eyes', 'butt', 'sexualOrientation'].forEach((f) => {
      if (req[f]) {
        query[f] = decodeURIComponent(req[f]);
      }
    });
    if (typeof req.verifiedDocument === 'boolean') {
      query.verifiedDocument = req.verifiedDocument;
    }
    if (typeof req.verifiedEmail === 'boolean') {
      query.verifiedEmail = req.verifiedEmail;
    }
    if (typeof req.verifiedAccount === 'boolean') {
      query.verifiedAccount = req.verifiedAccount;
    }
    if (typeof req.isFeaturedPerformer === 'boolean') {
      query.isFeaturedPerformer = req.isFeaturedPerformer;
    }
    if (req.fromAge && req.toAge) {
      query.dateOfBirth = {
        $gte: new Date(req.fromAge),
        $lte: new Date(req.toAge)
      };
    }
    if (req.age) {
      const fromAge = req.age.split('_')[0];
      const toAge = req.age.split('_')[1];
      const fromDate = moment().subtract(toAge, 'years').startOf('day').toDate();
      const toDate = moment().subtract(fromAge, 'years').startOf('day').toDate();
      query.dateOfBirth = {
        $gte: fromDate,
        $lte: toDate
      };
    }
    let sort: Record<string, SortOrder> = {
      isOnline: -1
    };
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.PerformerModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PerformerModel.countDocuments(query)
    ]);
    return {
      data: data.map((model) => PerformerDto.fromModel(model).toResponse(true)),
      total
    };
  }

  // TODO - should create new search service?
  public async search(
    req: PerformerSearchPayload,
    user: UserDto
  ): Promise<PageableData<Partial<PerformerDto>>> {
    const query: FilterQuery<Performer> = {
      status: PERFORMER_STATUSES.ACTIVE,
      verifiedDocument: true
    };
    let performers = [];
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      const searchValue = { $regex: regexp };
      query.$or = [
        { name: searchValue },
        { username: searchValue }
      ];
    }
    if (req.performerIds && req.performerIds.length) {
      performers = await this.PerformerModel.find({
        _id: { $in: req.performerIds }
      });
      if (performers.length) {
        performers = performers.map((item) => {
          const dto = PerformerDto.fromModel(item);
          return dto.toSearchResponse();
        });
        query._id = { $nin: req.performerIds };
      }
    }
    ['hair', 'pubicHair', 'ethnicity', 'country', 'bodyType', 'gender',
      'height', 'weight', 'eyes', 'butt', 'sexualOrientation'].forEach((f) => {
      if (req[f]) {
        query[f] = decodeURIComponent(req[f]);
      }
    });
    if (req.fromAge && req.toAge) {
      query.dateOfBirth = {
        $gte: moment(req.fromAge).startOf('day').toDate(),
        $lte: moment(req.toAge).startOf('day').toDate()
      };
    }
    if (req.age) {
      const fromAge = req.age.split('_')[0];
      const toAge = req.age.split('_')[1];
      const fromDate = moment().subtract(toAge, 'years').startOf('day').toDate();
      const toDate = moment().subtract(fromAge, 'years').startOf('day').toDate();
      query.dateOfBirth = {
        $gte: fromDate,
        $lte: toDate
      };
      if (req.age === 'over_50') {
        query.dateOfBirth = {
          $lte: moment().subtract(50, 'years').startOf('day').toDate()
        };
      }
    }
    if (typeof req.isFreeSubscription === 'boolean') {
      query.isFreeSubscription = req.isFreeSubscription;
    }
    if (typeof req.isFeaturedPerformer === 'boolean') {
      query.isFeaturedPerformer = req.isFeaturedPerformer;
    }
    if (req.categoryIds) {
      query.categoryIds = { $in: typeof req.categoryIds === 'string' ? [req.categoryIds] : req.categoryIds };
    }
    if (user?._id && typeof (req.followed === 'boolean') && req.followed) {
      const follows = await this.followService.findByFollowerId(user._id);
      const perIds = follows.map((f) => f.followingId);
      query._id = { $in: perIds };
    }
    if (user?._id && req.followed !== undefined && typeof (req.followed === 'boolean') && !req.followed) {
      const follows = await this.followService.findByFollowerId(user._id);
      const perIds = follows.map((f) => f.followingId);
      query._id = { $nin: perIds };
    }
    let sort: Record<string, SortOrder> | string = {
      isOnline: -1,
      createdAt: -1
    };
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    if (req.sortBy === 'online') {
      sort = { onlineAt: -1 };
    }
    if (req.sortBy === 'live') {
      sort = { streamingStatus: -1 };
    }
    if (req.sortBy === 'latest') {
      sort = '-createdAt';
    }
    if (req.sortBy === 'oldest') {
      sort = 'createdAt';
    }
    if (req.sortBy === 'popular') {
      sort = '-score';
    }
    const [data, total] = await Promise.all([
      this.PerformerModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.PerformerModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: performers,
        total
      };
    }

    let follows = [];
    if (user) {
      const performerIds = data.map((d) => d._id);
      // TODO - check and index me
      follows = await this.followService.findByFollowerId(user._id, {
        followingIds: performerIds
      });
    }

    const items = data.map((item) => {
      const dto = PerformerDto.fromModel(item);
      const followed = follows.find((f) => `${f.followingId}` === `${dto._id}`);
      dto.setIsFollowed(!!followed);
      return dto.toSearchResponse();
    });

    return {
      data: uniqBy([...performers, ...items], (i) => i._id),
      total
    };
  }

  public async findIdsByKeyword(ids: string[] | ObjectId[], q = ''): Promise<PerformerDto[]> {
    const query: Record<string, any> = {
      _id: {
        $in: ids
      }
    };
    if (q) {
      const regexp = new RegExp(q.toLowerCase(), 'i');
      query.$or = [
        {
          name: { $regex: regexp }
        },
        {
          username: { $regex: regexp }
        }
      ];
    }

    const items = await this.PerformerModel.find(query);
    return items.map((p) => PerformerDto.fromModel(p));
  }

  public async randomSearch(req: PerformerSearchPayload, user: UserDto): Promise<any> {
    const query: FilterQuery<Performer> = {
      status: PERFORMER_STATUSES.ACTIVE,
      verifiedDocument: true
    };
    if (typeof req.isFreeSubscription === 'boolean') {
      query.isFreeSubscription = req.isFreeSubscription;
    }
    if (typeof req.isFeaturedPerformer === 'boolean') {
      query.isFeaturedPerformer = req.isFeaturedPerformer;
    }
    const data = await this.PerformerModel.aggregate([
      { $match: query },
      { $sample: { size: 50 } }
    ]);
    let follows = [];
    if (user) {
      const performerIds = data.map((d) => d._id);
      follows = await this.followService.findByFollowerId(user._id, {
        followingIds: performerIds
      });
    }

    const items = data.map((item) => {
      const dto = PerformerDto.fromModel(item);
      const followed = follows.find((f) => `${f.followingId}` === `${item._id}`);
      dto.setIsFollowed(!!followed);
      return dto.toSearchResponse();
    });

    return {
      data: items
    };
  }
}
