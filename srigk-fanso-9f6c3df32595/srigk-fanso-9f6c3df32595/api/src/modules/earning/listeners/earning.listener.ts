import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { Model } from 'mongoose';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import { TOKEN_TRANSACTION_SUCCESS_CHANNEL, PURCHASE_ITEM_STATUS } from 'src/modules/token-transaction/constants';
import { EVENT } from 'src/kernel/constants';
import { PerformerService } from 'src/modules/performer/services';
import { SettingService } from 'src/modules/settings';
import { SocketUserService } from 'src/modules/socket/services/socket-user.service';
import { UserService } from 'src/modules/user/services';
import { PaymentTransactionDto } from 'src/modules/payment/dtos';
import { PAYMENT_TYPE, TRANSACTION_SUCCESS_CHANNEL } from 'src/modules/payment/constants';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { EarningDto } from '../dtos/earning.dto';
import { SETTING_KEYS } from '../../settings/constants';
import { Earning } from '../schemas/earning.schema';

const EARNING_TOKEN_TOPIC = 'EARNING_TOKEN_TOPIC';
const EARNING_MONEY_TOPIC = 'EARNING_MONEY_TOPIC';

@Injectable()
export class TransactionEarningListener {
  constructor(
    @InjectModel(Earning.name) private readonly EarningModel: Model<Earning>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly queueEventService: QueueMessageService,
    private readonly socketUserService: SocketUserService
  ) {
    this.queueEventService.subscribe(
      TOKEN_TRANSACTION_SUCCESS_CHANNEL,
      EARNING_TOKEN_TOPIC,
      this.handleListenEarningToken.bind(this)
    );
    this.queueEventService.subscribe(
      TRANSACTION_SUCCESS_CHANNEL,
      EARNING_MONEY_TOPIC,
      this.handleListenEarningMoney.bind(this)
    );
  }

  public async handleListenEarningToken(
    { data: event }: QueueEvent<Record<string, any>>
  ): Promise<EarningDto> {
    if (event.eventName !== EVENT.CREATED) {
      return;
    }
    const transaction = event.data;
    if (!transaction || transaction.status !== PURCHASE_ITEM_STATUS.SUCCESS || !transaction.totalPrice) {
      return;
    }
    const [
      settingCommission, performer
    ] = await Promise.all([
      SettingService.getValueByKey(SETTING_KEYS.PERFORMER_COMMISSION),
      this.performerService.findById(transaction.performerId)
    ]);

    const commission = performer.commissionPercentage || settingCommission;

    const netPrice = transaction.totalPrice - transaction.totalPrice * commission;

    // TODO - should call service create
    const newEarning = new this.EarningModel();
    newEarning.set('siteCommission', commission);
    newEarning.set('grossPrice', transaction.totalPrice);
    newEarning.set('netPrice', netPrice);
    newEarning.set('performerId', transaction.performerId);
    newEarning.set('userId', transaction.sourceId);
    newEarning.set('transactionId', transaction._id);
    newEarning.set('sourceType', transaction.target);
    newEarning.set('type', transaction.type);
    newEarning.set('createdAt', transaction.createdAt);
    newEarning.set('isPaid', false);
    newEarning.set('paymentGateway', 'system');
    newEarning.set('isToken', true);
    newEarning.set('createdAt', new Date());
    newEarning.set('updatedAt', new Date());
    await newEarning.save();
    const dto = EarningDto.fromModel(newEarning);
    // update balance
    await this.updateBalance(newEarning.grossPrice, netPrice, dto);
    await this.notifyPerformerBalance(newEarning.performerId, netPrice);
  }

  public async handleListenEarningMoney(
    { data: event }: QueueEvent<Record<string, any>>
  ): Promise<EarningDto> {
    if (event.eventName !== EVENT.CREATED) {
      return;
    }
    const transaction = event.data as PaymentTransactionDto;
    if (!transaction || transaction.status !== PURCHASE_ITEM_STATUS.SUCCESS || !transaction.totalPrice) {
      return;
    }
    if (![PAYMENT_TYPE.MONTHLY_SUBSCRIPTION, PAYMENT_TYPE.YEARLY_SUBSCRIPTION].includes(transaction.type)) {
      return;
    }
    const [
      settingCommission, performer
    ] = await Promise.all([
      SettingService.getValueByKey(SETTING_KEYS.PERFORMER_COMMISSION),
      this.performerService.findById(transaction.performerId)
    ]);
    const commission = performer.commissionPercentage || settingCommission;
    const netPrice = transaction.totalPrice - transaction.totalPrice * commission;
    const newEarning = new this.EarningModel();
    newEarning.set('siteCommission', commission);
    newEarning.set('grossPrice', transaction.totalPrice);
    newEarning.set('netPrice', netPrice);
    newEarning.set('performerId', transaction.performerId);
    newEarning.set('userId', transaction.sourceId);
    newEarning.set('transactionId', transaction._id);
    newEarning.set('sourceType', transaction.target);
    newEarning.set('type', transaction.type);
    newEarning.set('createdAt', transaction.createdAt);
    newEarning.set('updatedAt', transaction.updatedAt);
    newEarning.set('paymentGateway', transaction.paymentGateway);
    newEarning.set('isPaid', false);
    newEarning.set('isToken', false);
    newEarning.set('createdAt', new Date());
    newEarning.set('updatedAt', new Date());
    await newEarning.save();

    const dto = EarningDto.fromModel(newEarning);
    // update balance
    await this.updateBalance(newEarning.grossPrice, netPrice, dto);
    await this.notifyPerformerBalance(newEarning.performerId, netPrice);
  }

  private async updateBalance(userTokens: number, performerTokens: number, earning: EarningDto) {
    await Promise.all([
      this.performerService.increaseBalance(earning.performerId, performerTokens),
      earning.isToken && this.userService.increaseBalance(
        earning.userId,
        -userTokens
      )
    ]);
  }

  private async notifyPerformerBalance(performerId: ObjectId, token: number) {
    await this.socketUserService.emitToUsers(performerId, 'update_balance', {
      token
    });
  }
}
