import {
  Injectable, Inject, ForbiddenException, forwardRef, HttpException
} from '@nestjs/common';
import {
  FilterQuery, Model, SortOrder
} from 'mongoose';
import { PerformerService } from 'src/modules/performer/services';
import { MailerService } from 'src/modules/mailer';
import { SettingService } from 'src/modules/settings';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import {
  EntityNotFoundException,
  QueueMessageService
} from 'src/kernel';
import { merge, uniq } from 'lodash';
import { toObjectId } from 'src/kernel/helpers/string.helper';
import * as moment from 'moment';
import { UserDto } from 'src/modules/user/dtos';
import { EarningService } from 'src/modules/earning/services/earning.service';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { EVENT } from 'src/kernel/constants';
import {
  PAYOUT_REQUEST_CHANEL, SOURCE_TYPE, STATUSES
} from '../constants';
import { DuplicateRequestException, InvalidRequestTokenException } from '../exceptions';
import { PayoutRequestDto } from '../dtos/payout-request.dto';
import {
  PayoutRequestCreatePayload,
  PayoutRequestSearchPayload,
  PayoutRequestUpdatePayload,
  PayoutRequestPerformerUpdatePayload
} from '../payloads/payout-request.payload';
import { PayoutRequest } from '../schemas/payout-request.schema';

@Injectable()
export class PayoutRequestService {
  constructor(
    @InjectModel(PayoutRequest.name)
    private readonly PayoutRequestModel: Model<PayoutRequest>,
    private readonly queueEventService: QueueMessageService,
    private readonly mailService: MailerService,
    @Inject(forwardRef(() => EarningService))
    private readonly earningService: EarningService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService
  ) { }

  public async search(
    req: PayoutRequestSearchPayload,
    user?: UserDto
  ): Promise<any> {
    const query: FilterQuery<PayoutRequest> = {};
    if (req.sourceId) query.sourceId = toObjectId(req.sourceId);
    if (req.source) query.source = req.source;
    if (req.status) query.status = req.status;

    let sort: Record<string, SortOrder> = {
      createdAt: -1
    };

    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }

    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }

    const [data, total] = await Promise.all([
      this.PayoutRequestModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PayoutRequestModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const sourceIds = uniq(data.map((r) => r.sourceId));
    const sources = sourceIds.length && user?.roles?.includes('admin') ? await this.performerService.findByIds(sourceIds) : [];

    const requests = data.map((item) => {
      const dto = PayoutRequestDto.fromModel(item);
      const sourceInfo = sources.find((s) => s && s._id.toString() === item.sourceId.toString());
      dto.setSourceInfo(sourceInfo);
      return dto;
    });
    return {
      total,
      data: requests
    };
  }

  public async findById(id: string | object): Promise<PayoutRequestDto> {
    const request = await this.PayoutRequestModel.findById(id);
    return PayoutRequestDto.fromModel(request);
  }

  public async performerCreate(
    payload: PayoutRequestCreatePayload,
    user: UserDto
  ): Promise<PayoutRequestDto> {
    const performer = await this.performerService.findById(user._id);
    const minimumPayoutAmount = SettingService.getValueByKey(SETTING_KEYS.MINIMUM_PAYOUT_AMOUNT) || 50;
    if (payload.requestTokens < minimumPayoutAmount) {
      throw new HttpException(`Minimum payout amount is $${minimumPayoutAmount} `, 422);
    }
    let paymentAccountInfo = null;
    if (payload.paymentAccountType === 'paypal') {
      const paypalAccount = await this.performerService.getPaymentSetting(user._id, 'paypal');
      if (!paypalAccount?.value?.email) {
        throw new HttpException('You have not provided your Paypal account yet, please try again later', 422);
      }
      paymentAccountInfo = paypalAccount;
    }
    if (payload.paymentAccountType === 'banking') {
      paymentAccountInfo = await this.performerService.getBankInfo(user._id);
      if (!paymentAccountInfo || !paymentAccountInfo.firstName || !paymentAccountInfo.lastName || !paymentAccountInfo.bankAccount) {
        throw new HttpException('Missing banking information', 404);
      }
    }
    const data = {
      ...payload,
      paymentAccountInfo,
      source: SOURCE_TYPE.PERFORMER,
      tokenConversionRate: SettingService.getValueByKey(SETTING_KEYS.TOKEN_CONVERSION_RATE) || 1,
      sourceId: user._id,
      updatedAt: new Date(),
      createdAt: new Date()
    };

    const query = {
      // source: SOURCE_TYPE.PERFORMER, // do not need to search by source, due to index and mongoid is different
      sourceId: user._id,
      status: STATUSES.PENDING
    };
    const request = await this.PayoutRequestModel.findOne(query);
    if (request) {
      throw new DuplicateRequestException();
    }
    if (performer.balance < data.requestTokens) {
      throw new InvalidRequestTokenException();
    }
    const resp = await this.PayoutRequestModel.create(data);
    const adminEmail = (SettingService.getValueByKey(SETTING_KEYS.ADMIN_EMAIL)) || process.env.ADMIN_EMAIL;
    adminEmail && await this.mailService.send({
      subject: 'New payout request',
      to: adminEmail,
      data: {
        requestAmount: resp.requestTokens,
        paymentAccountType: resp.paymentAccountType,
        requestName: user?.name || user?.username || 'N/A'
      },
      template: 'admin-payout-request'
    });
    return PayoutRequestDto.fromModel(resp);
  }

  public async calculate(
    user: UserDto,
    payload?: any
  ): Promise<{
    totalEarnedTokens: number;
    previousPaidOutTokens: number;
    remainingUnpaidTokens: number;
  }> {
    let performerId = user._id;
    if (user.roles && user.roles.includes('admin') && payload.performerId) {
      performerId = payload.performerId;
    }
    const [totalEarnedTokens, previousPaidOutTokens, performer] = await Promise.all([
      this.earningService.getTotalEarnByPerformerId(performerId),
      this.PayoutRequestModel.aggregate([
        {
          $match: {
            sourceId: toObjectId(performerId),
            status: STATUSES.DONE
          }
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: '$requestTokens'
            }
          }
        }
      ]),
      this.performerService.findById(toObjectId(performerId))
    ]);

    return {
      totalEarnedTokens,
      previousPaidOutTokens: previousPaidOutTokens[0]?.total || 0,
      remainingUnpaidTokens: performer.balance || 0
    };
  }

  public async performerUpdate(
    id: string,
    payload: PayoutRequestPerformerUpdatePayload,
    user: UserDto
  ): Promise<PayoutRequestDto> {
    const payout = await this.PayoutRequestModel.findOne({ _id: id });
    if (!payout) {
      throw new EntityNotFoundException();
    }
    const performer = await this.performerService.findById(user._id);
    if (performer._id.toString() !== payout.sourceId.toString()) {
      throw new ForbiddenException();
    }

    let paymentAccountInfo = null;
    if (payload.paymentAccountType === 'paypal') {
      const paypalAccount = await this.performerService.getPaymentSetting(performer._id, 'paypal');
      if (!paypalAccount?.value?.email) {
        throw new HttpException('You have not provided your Paypal account yet, please try again later', 422);
      }
      paymentAccountInfo = paypalAccount;
    }
    if (payload.paymentAccountType === 'banking') {
      paymentAccountInfo = await this.performerService.getBankInfo(performer._id);
      if (!paymentAccountInfo || !paymentAccountInfo.firstName || !paymentAccountInfo.lastName || !paymentAccountInfo.bankAccount) {
        throw new HttpException('Missing banking information', 404);
      }
    }
    const minimumPayoutAmount = SettingService.getValueByKey(SETTING_KEYS.MINIMUM_PAYOUT_AMOUNT) || 50;
    if (payload.requestTokens < minimumPayoutAmount) {
      throw new HttpException(`Minimum payout amount is $${minimumPayoutAmount} `, 422);
    }
    if (performer.balance < payout.requestTokens) {
      throw new InvalidRequestTokenException();
    }
    merge(payout, {
      ...payload,
      paymentAccountInfo
    });
    payout.updatedAt = new Date();
    payout.tokenConversionRate = SettingService.getValueByKey(SETTING_KEYS.TOKEN_CONVERSION_RATE) || 1;
    await payout.save();
    // const adminEmail = (SettingService.getValueByKey(SETTING_KEYS.ADMIN_EMAIL)) || process.env.ADMIN_EMAIL;
    // adminEmail && await this.mailService.send({
    //   subject: 'New payout request',
    //   to: adminEmail,
    //   data: {
    //     request: payout,
    //     performer
    //   },
    //   template: 'admin-payout-request'
    // });
    return PayoutRequestDto.fromModel(payout);
  }

  public async checkPending(user: UserDto): Promise<{ valid: boolean }> {
    const count = await this.PayoutRequestModel.countDocuments({
      sourceId: user._id,
      status: 'pending'
    });
    return {
      valid: count < 1
    };
  }

  public async details(id: string, user: UserDto): Promise<PayoutRequestDto> {
    const [payout, performer] = await Promise.all([
      this.findById(id),
      this.performerService.findById(user._id)
    ]);
    if (!payout || !performer) {
      throw new EntityNotFoundException();
    }

    if (user._id.toString() !== payout.sourceId.toString()) {
      throw new ForbiddenException();
    }
    payout.setSourceInfo(performer);
    return payout;
  }

  public async adminDetails(id: string) {
    const payout = await this.findById(id);
    if (!payout) {
      throw new EntityNotFoundException();
    }
    const { sourceId, source, paymentAccountType } = payout;
    if (source === SOURCE_TYPE.PERFORMER) {
      const sourceInfo = await this.performerService.findById(sourceId);
      payout.setSourceInfo(sourceInfo);
      if (!payout.paymentAccountInfo) {
        if (paymentAccountType === 'paypal') {
          const paymentAccountInfo = await this.performerService.getPaymentSetting(sourceInfo._id, 'paypal');
          payout.setPaymentAccountInfo(paymentAccountInfo);
        }
        if (paymentAccountType === 'banking') {
          const paymentAccountInfo = await this.performerService.getBankInfo(sourceInfo._id);
          payout.setPaymentAccountInfo(paymentAccountInfo);
        }
      }
    }
    return payout;
  }

  public async adminDelete(id: string) {
    const payout = await this.findById(id);
    if (!payout) {
      throw new EntityNotFoundException();
    }
    if ([STATUSES.DONE, STATUSES.REJECTED].includes(payout.status)) {
      throw new ForbiddenException();
    }
    await this.PayoutRequestModel.deleteOne({ _id: payout._id });
    return { deleted: true };
  }

  public async adminUpdateStatus(
    id: string | ObjectId,
    payload: PayoutRequestUpdatePayload
  ): Promise<PayoutRequestDto> {
    const request = await this.PayoutRequestModel.findById(id);
    if (!request) {
      throw new EntityNotFoundException();
    }

    const oldStatus = request.status;
    merge(request, payload);
    request.updatedAt = new Date();
    await request.save();
    const dto = PayoutRequestDto.fromModel(request);
    await this.queueEventService.publish(PAYOUT_REQUEST_CHANEL, {
      eventName: EVENT.UPDATED,
      data: {
        request: dto,
        oldStatus
      }
    });
    return dto;
  }
}
