import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { EntityNotFoundException, PageableData } from 'src/kernel';
import { toObjectId } from 'src/kernel/helpers/string.helper';
import { UserService } from 'src/modules/user/services';
import { UserDto } from 'src/modules/user/dtos';
import * as moment from 'moment';
import { uniq, uniqBy } from 'lodash';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { AsyncParser } from 'json2csv';
import { PerformerDto } from 'src/modules/performer/dtos';
import {
  EarningSearchRequestPayload,
  UpdateEarningStatusPayload
} from '../payloads';
import { PerformerService } from '../../performer/services';
import { EarningDto, IEarningStatResponse } from '../dtos/earning.dto';
import { PaymentService } from '../../payment/services';
import { Earning } from '../schemas/earning.schema';

@Injectable()
export class EarningService {
  constructor(
    @InjectModel(Earning.name) private readonly EarningModel: Model<Earning>,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    private readonly paymentService: PaymentService
  ) { }

  public async adminSearch(
    req: EarningSearchRequestPayload
  ): Promise<PageableData<EarningDto>> {
    const query: FilterQuery<Earning> = {};
    if (req.performerId) query.performerId = req.performerId;
    if (req.transactionId) query.transactionId = req.transactionId;
    if (req.sourceType) query.sourceType = req.sourceType;
    if (req.type) query.type = req.type;
    if (typeof req.isToken === 'boolean') {
      query.isToken = req.isToken;
    }
    if (req.isPaid) {
      query.isPaid = req.isPaid;
    }

    const sort: Record<string, SortOrder> = {
      createdAt: -1
    };

    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }

    const [data, total] = await Promise.all([
      this.EarningModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.EarningModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const PIds = uniqBy(data, (item) => item.performerId?.toString())
      .filter((item) => !!item.performerId)
      .map((d) => d.performerId);
    const UIds = uniqBy(data, (item) => item.userId?.toString())
      .filter((item) => !!item.userId)
      .map((d) => d.userId);
    const [users, performers] = await Promise.all([
      this.userService.findByIds(UIds) || [],
      this.performerService.findByIds(PIds) || []
    ]);

    const earnings = data.map((d) => {
      const dto = EarningDto.fromModel(d);
      const performer = dto.performerId && performers.find((p) => p._id.toString() === dto.performerId.toString());

      const user = dto.userId && users.find((p) => p._id.toString() === dto.userId.toString());
      dto.setPerformerInfo(performer);
      dto.setUserInfo(user);
      return dto;
    });
    return {
      data: earnings,
      total
    };
  }

  public async search(
    req: EarningSearchRequestPayload,
    user: UserDto
  ): Promise<PageableData<EarningDto>> {
    const query: FilterQuery<Earning> = {
      performerId: user._id
    };
    if (req.sourceType) query.sourceType = req.sourceType;
    if (req.type) query.type = req.type;
    if (typeof req.isToken === 'boolean') query.isToken = req.isToken;
    if (typeof req.isPaid === 'boolean') query.isPaid = req.isPaid;

    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }

    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'createdAt']: req.sort || -1
    };

    const [data, total] = await Promise.all([
      this.EarningModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.EarningModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const UIds = uniqBy(data, (item) => item.userId?.toString())
      .filter((item) => !!item.userId)
      .map((d) => d.userId);
    const users = UIds.length ? await this.userService.findByIds(UIds) : [];

    const earnings = data.map((d) => {
      const dto = EarningDto.fromModel(d);
      const u = dto.userId && users.find(
        (p) => p._id.toString() === dto.userId.toString()
      );
      dto.setUserInfo(u);
      return dto;
    });
    return {
      data: earnings,
      total
    };
  }

  public async details(id: string | ObjectId): Promise<EarningDto> {
    const earning = await this.EarningModel.findById(toObjectId(id));
    const transaction = await this.paymentService.findById(earning.transactionId);
    if (!earning || !transaction) {
      throw new EntityNotFoundException();
    }
    const [user, performer] = await Promise.all([
      earning.userId ? this.userService.findById(earning.userId) : null,
      earning.performerId ? this.performerService.findById(earning.performerId) : null
    ]);
    const data = EarningDto.fromModel(earning);
    data.setPerformerInfo(performer);
    data.setUserInfo(user);
    data.setTransactionInfo(transaction);
    return data;
  }

  public async stats(
    req: EarningSearchRequestPayload
  ): Promise<IEarningStatResponse> {
    const query: FilterQuery<Earning> = {};
    if (req.performerId) query.performerId = toObjectId(req.performerId);
    if (req.transactionId) query.transactionId = toObjectId(req.transactionId);
    if (req.sourceType) query.sourceType = req.sourceType;
    if (req.type) query.type = req.type;
    if (typeof req.isToken === 'boolean') query.isToken = req.isToken;
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const [totalGrossPrice, totalNetPrice] = await Promise.all([
      this.EarningModel.aggregate([
        {
          $match: query
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: '$grossPrice'
            }
          }
        }
      ]),
      this.EarningModel.aggregate([
        {
          $match: query
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: '$netPrice'
            }
          }
        }
      ])
    ]);
    const totalGross = (totalGrossPrice && totalGrossPrice.length && totalGrossPrice[0].total) || 0;
    const totalNet = (totalNetPrice && totalNetPrice.length && totalNetPrice[0].total) || 0;
    const totalSiteCommission = totalGross - totalNet;
    return {
      totalGrossPrice: totalGross,
      totalNetPrice: totalNet,
      totalSiteCommission
    };
  }

  public async updatePaidStatus(
    payload: UpdateEarningStatusPayload
  ): Promise<any> {
    if (!payload.fromDate) throw new Error('Date invalid');
    if (!payload.toDate) throw new Error('Date invalid');
    const query = {} as any;

    if (payload.fromDate && payload.toDate) {
      query.createdAt = {
        $gt: new Date(payload.fromDate),
        $lte: new Date(payload.toDate)
      };
    }

    if (payload.performerId) {
      query.performerId = payload.performerId;
    }
    return this.EarningModel.updateMany(query, {
      $set: { isPaid: true, paidAt: new Date() }
    });
  }

  public async totalNetAmount() {
    const res = await this.EarningModel.aggregate([
      {
        $match: {}
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: '$netPrice'
          }
        }
      }
    ]);
    return (res && res.length && res[0].total) || 0;
  }

  public async totalGrossAmount(): Promise<number> {
    const res = await this.EarningModel.aggregate([
      {
        $match: {}
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: '$grossPrice'
          }
        }
      }
    ]);
    return (res && res.length && res[0].total) || 0;
  }

  public async getTotalEarnByPerformerId(performerId: string | ObjectId): Promise<number> {
    const res = await this.EarningModel.aggregate([
      {
        $match: {
          performerId: toObjectId(performerId)
        }
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: '$netPrice'
          }
        }
      }
    ]);
    if (!res?.length) return 0;
    return res[0].total;
  }

  public async adminExportCsv(
    req: EarningSearchRequestPayload
  ) {
    const query = {} as any;
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.type) {
      query.type = req.type;
    }
    const data = await this.EarningModel.find(query).lean();
    const userIds = uniq(data.map((s) => `${s.userId}`));
    const performerIds = uniq(data.map((s) => `${s.performerId}`));
    const [users, performers] = await Promise.all([
      this.userService.findByIds(userIds),
      this.performerService.findByIds(performerIds)
    ]);
    const earnings = data.map((d) => {
      const earning = EarningDto.fromModel(d);
      const userInfo = users.find((u) => `${u._id}` === `${d.userId}`);
      const performerInfo = performers.find((u) => `${u._id}` === `${d.performerId}`);
      earning.userInfo = userInfo ? userInfo.toResponse() : null;
      earning.performerInfo = performerInfo ? performerInfo.toResponse() : null;
      return earning;
    });

    const jsonData = earnings.map((c, index) => ({
      index: index + 1,
      user: c?.userInfo?.name || c?.userInfo?.username,
      performer: c?.performerInfo?.name || c?.performerInfo?.username,
      type: c.type,
      siteCommission: c.siteCommission,
      grossPrice: c.grossPrice,
      netPrice: c.netPrice,
      createdAt: c.createdAt
    }));
    const fields = [{
      label: '#',
      value: 'index'
    }, {
      label: 'User',
      value: 'user'
    }, {
      label: 'Model',
      value: 'performer'
    },
    {
      label: 'Type',
      value: 'type'
    },
    {
      label: 'GROSS',
      value: (row) => `$${row.grossPrice}`
    },
    {
      label: 'Commission',
      value: (row) => `${row.siteCommission * 100}%`
    }, {
      label: 'NET',
      value: (row) => `$${row.netPrice}`
    },
    {
      label: 'Date',
      value: (row) => moment(row.createdAt).format('YYYY/MM/DD')
    }];

    const opts = { fields };
    const transformOpts = { };
    const asyncOpts = {};
    const parser = new AsyncParser(opts, transformOpts, asyncOpts);
    return parser.parse(jsonData);
  }

  public async exportCsv(
    req: EarningSearchRequestPayload,
    user: UserDto
  ) {
    const query = {
      performerId: user._id
    } as any;
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.type) {
      query.type = req.type;
    }
    const data = await this.EarningModel.find(query).lean();
    const userIds = uniq(data.map((s) => `${s.userId}`));
    const users = await this.userService.findByIds(userIds);
    const earnings = data.map((d) => {
      const earning = EarningDto.fromModel(d);
      const userInfo = users.find((u) => `${u._id}` === `${d.userId}`);
      earning.userInfo = userInfo ? userInfo.toResponse() : null;
      return earning;
    });

    const jsonData = earnings.map((c, index) => ({
      index: index + 1,
      user: c?.userInfo?.name || c?.userInfo?.username,
      type: c.type,
      siteCommission: c.siteCommission,
      grossPrice: c.grossPrice,
      netPrice: c.netPrice,
      createdAt: c.createdAt
    }));
    const fields = [{
      label: '#',
      value: 'index'
    }, {
      label: 'User',
      value: 'user'
    }, {
      label: 'Type',
      value: 'type'
    }, {
      label: 'Gross',
      value: (row) => `$${row.grossPrice}`
    },
    {
      label: 'Site Commission',
      value: (row) => `${row.siteCommission * 100}%`
    }, {
      label: 'Net',
      value: (row) => `$${row.netPrice}`
    },
    {
      label: 'Date',
      value: (row) => moment(row.createdAt).format('YYYY/MM/DD')
    }];

    const opts = { fields };
    const transformOpts = { };
    const asyncOpts = {};
    const parser = new AsyncParser(opts, transformOpts, asyncOpts);
    return parser.parse(jsonData);
  }
}
