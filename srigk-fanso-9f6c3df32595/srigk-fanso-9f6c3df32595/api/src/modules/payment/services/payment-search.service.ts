import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PerformerService } from 'src/modules/performer/services';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import * as moment from 'moment';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserService } from 'src/modules/user/services';
import { InjectModel } from '@nestjs/mongoose';
import { PageableData } from 'src/kernel';
import { PaymentSearchPayload } from '../payloads';
import { PaymentTransaction } from '../schemas';
import { PaymentTransactionDto } from '../dtos';

@Injectable()
export class PaymentSearchService {
  constructor(
    @InjectModel(PaymentTransaction.name) private readonly PaymentTransactionModel: Model<PaymentTransaction>,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService
  ) { }

  public async getUserTransactions(req: PaymentSearchPayload, user: PerformerDto): Promise<PageableData<Partial<PaymentTransactionDto>>> {
    const query: FilterQuery<PaymentTransaction> = {
      sourceId: user._id
    };
    if (req.type) query.type = req.type;
    if (req.status) query.status = req.status;
    if (req.performerId) query.performerId = req.performerId;
    if (req.performerIds) query.performerId = { $in: req.performerIds };
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'updatedAt']: req.sort || -1
    };
    const [data, total] = await Promise.all([
      this.PaymentTransactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PaymentTransactionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const PIds = data.map((d) => d.performerId);
    const [performers] = await Promise.all([
      this.performerService.findByIds(PIds)
    ]);
    const transactions = data.map((model) => {
      const dto = PaymentTransactionDto.fromModel(model);
      if (model.performerId) {
        const performerInfo = performers.find(
          (t) => t._id.toString() === model.performerId.toString()
        );
        dto.setPerformerInfo(performerInfo);
      }
      return dto.toResponse();
    });
    return {
      data: transactions,
      total
    };
  }

  public async adminGetUserTransactions(req: PaymentSearchPayload): Promise<PageableData<Partial<PaymentTransactionDto>>> {
    const query: FilterQuery<PaymentTransaction> = {};
    if (req.sourceId) query.sourceId = req.sourceId;
    if (req.source) query.source = req.source;
    if (req.type) query.type = req.type;
    if (req.status) query.status = req.status;
    if (req.target) query.target = req.target;
    if (req.targetId) query.targetId = req.targetId;
    if (req.performerId) query.performerId = req.performerId;
    if (req.performerIds) query.performerId = { $in: req.performerIds };
    if (req.paymentGateway) query.paymentGateway = req.paymentGateway;
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'updatedAt']: req.sort || -1
    };
    const [data, total] = await Promise.all([
      this.PaymentTransactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PaymentTransactionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const UIds = data.map((d) => d.sourceId);
    const PIds = data.map((d) => d.targetId);
    const [users, performers] = await Promise.all([
      this.userService.findByIds(UIds),
      this.performerService.findByIds(PIds)
    ]);
    const transactions = data.map((model) => {
      const dto = PaymentTransactionDto.fromModel(model);
      if (model.sourceId) {
        const sourceInfo = users.find(
          (t) => t._id.toString() === model.sourceId.toString()
        );
        dto.setSourceInfo(sourceInfo);
      }
      if (model.performerId) {
        const performerInfo = performers.find(
          (t) => t._id.toString() === model.performerId.toString()
        );
        dto.setPerformerInfo(performerInfo);
      }
      return dto.toResponse(true);
    });

    return {
      data: transactions,
      total
    };
  }

  public async findByQuery(query: any) {
    return this.PaymentTransactionModel.find(query);
  }
}
