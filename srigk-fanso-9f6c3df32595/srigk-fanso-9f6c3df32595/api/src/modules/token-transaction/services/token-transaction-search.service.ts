import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PerformerService } from 'src/modules/performer/services';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import * as moment from 'moment';
import { uniq } from 'lodash';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserService } from 'src/modules/user/services';
import { InjectModel } from '@nestjs/mongoose';
import { PageableData } from 'src/kernel';
import { ObjectId } from 'mongodb';
import { PaymentTokenSearchPayload } from '../payloads';
import { TokenTransactionDto } from '../dtos';
import { TokenTransaction } from '../schemas';
import { TokenTransactionService } from './token-transaction.service';

@Injectable()
export class TokenTransactionSearchService {
  constructor(
    @InjectModel(TokenTransaction.name) private readonly TokenTransactionModel: Model<TokenTransaction>,
    private readonly tokenTransactionService: TokenTransactionService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService
  ) { }

  public async getUserTransactionsToken(
    req: PaymentTokenSearchPayload,
    user: PerformerDto
  ): Promise<PageableData<TokenTransactionDto>> {
    const query: FilterQuery<TokenTransaction> = {
      sourceId: user._id
    };
    if (req.status) query.status = req.status;
    if (req.type) query.type = req.type;
    if (req.performerId) query.performerId = req.performerId;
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
      this.TokenTransactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.TokenTransactionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = uniq(data.map((d) => d.performerId));
    const [performers] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : []
    ]);
    const transactions = data.map((d) => {
      const dto = TokenTransactionDto.fromModel(d);
      if (dto.performerId) {
        const performerInfo = performers.find((t) => t._id.toString() === dto.performerId.toString());
        dto.setPerformerInfo(performerInfo);
      }
      return dto;
    });
    return {
      total,
      data: transactions
    };
  }

  public async adminGetUserTransactionsToken(req: PaymentTokenSearchPayload): Promise<PageableData<TokenTransactionDto>> {
    const query: FilterQuery<TokenTransaction> = {};
    if (req.sourceId) query.sourceId = req.sourceId;
    // if (req.source) query.source = req.source;
    if (req.status) query.status = req.status;
    if (req.type) query.type = req.type;
    // if (req.target) query.target = req.target;
    if (req.targetId) query.targetId = req.targetId;
    if (req.performerId) query.performerId = req.performerId;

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
      this.TokenTransactionModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.TokenTransactionModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const sourceIds = data.map((d) => d.sourceId);
    const performerIds = data.map((d) => d.performerId);
    const [users, performers] = await Promise.all([
      this.userService.findByIds(sourceIds),
      this.performerService.findByIds(performerIds)
    ]);
    const transactions = data.map((transaction) => {
      const dto = TokenTransactionDto.fromModel(transaction);
      const sourceInfo = transaction.sourceId && users.find((t) => t._id.toString() === transaction.sourceId.toString());
      const performerInfo = transaction.performerId && performers.find((t) => t._id.toString() === transaction.performerId.toString());

      dto.setSourceInfo(sourceInfo);
      dto.setPerformerInfo(performerInfo);
      return dto;
    });
    return {
      total,
      data: transactions
    };
  }

  // TODO - check and refactor me
  public async findByQuery(query): Promise<TokenTransactionDto[]> {
    const models = await this.TokenTransactionModel.find(query);
    return models.map((model) => TokenTransactionDto.fromModel(model));
  }

  public async findSuccessPaymentBySourceId(sourceId: string | ObjectId, options?: {
    targetIds?: string[] | ObjectId[]
  }): Promise<TokenTransactionDto[]> {
    return this.tokenTransactionService.findSuccessPaymentBySourceId(sourceId, options);
  }
}
