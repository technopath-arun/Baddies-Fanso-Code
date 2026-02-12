import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { Model } from 'mongoose';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import {
  TRANSACTION_SUCCESS_CHANNEL, PAYMENT_TYPE, PAYMENT_STATUS
} from 'src/modules/payment/constants';
import { EVENT } from 'src/kernel/constants';
import * as moment from 'moment';
import { PaymentTransactionDto } from 'src/modules/payment/dtos';
import { PerformerService } from 'src/modules/performer/services';
import { UserService } from 'src/modules/user/services';
import { InjectModel } from '@nestjs/mongoose';
import { SubscriptionDto } from '../dtos/subscription.dto';
import {
  SUBSCRIPTION_TYPE, SUBSCRIPTION_STATUS, NEW_SUBSCRIPTION_CHANNEL,
  SUBSCRIPTION_CHANNEL
} from '../constants';
import { Subscription } from '../schemas/subscription.schema';

const UPDATE_SUBSCRIPTION_TOPIC = 'UPDATE_SUBSCRIPTION_TOPIC';

@Injectable()
export class TransactionSubscriptionListener {
  constructor(
    @InjectModel(Subscription.name) private readonly SubscriptionModel: Model<Subscription>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      TRANSACTION_SUCCESS_CHANNEL,
      UPDATE_SUBSCRIPTION_TOPIC,
      this.handleListenSubscription.bind(this)
    );
  }

  public async handleListenSubscription(
    { data: event }: QueueEvent<Record<string, any>>
  ): Promise<SubscriptionDto> {
    if (![EVENT.CREATED].includes(event.eventName)) return;
    const transaction = event.data as PaymentTransactionDto;
    if (transaction.status !== PAYMENT_STATUS.SUCCESS) return;
    if (![
      PAYMENT_TYPE.MONTHLY_SUBSCRIPTION,
      PAYMENT_TYPE.YEARLY_SUBSCRIPTION,
      PAYMENT_TYPE.FREE_SUBSCRIPTION
    ].includes(transaction.type)) return;

    const subscription = await this.SubscriptionModel.findOne({
      userId: transaction.sourceId,
      performerId: transaction.performerId
    });
    const performer = await this.performerService.findById(transaction.performerId);
    if (!performer) return;
    // do not pass subscriptionId to existed subscription because Stripe already have subscriptionId
    const subscriptionId = transaction?.paymentResponseInfo?.subscriptionId || transaction?.paymentResponseInfo?.subscription_id;
    // eslint-disable-next-line no-nested-ternary
    let expiredAt = moment().endOf('day').toDate();
    let nextRecurringDate = expiredAt;
    // eslint-disable-next-line no-nested-ternary
    const subscriptionType = transaction.type === PAYMENT_TYPE.MONTHLY_SUBSCRIPTION
      ? SUBSCRIPTION_TYPE.MONTHLY
      : transaction.type === PAYMENT_TYPE.YEARLY_SUBSCRIPTION
        ? SUBSCRIPTION_TYPE.YEARLY : SUBSCRIPTION_TYPE.FREE;

    if (subscription) {
      if (subscription.status !== SUBSCRIPTION_STATUS.ACTIVE || (!subscription.usedFreeSubscription && transaction.type === PAYMENT_TYPE.FREE_SUBSCRIPTION)) {
        await Promise.all([
          this.performerService.updateSubscriptionStat(subscription.performerId, 1),
          this.userService.increaseStats(subscription.userId, { 'stats.totalSubscriptions': 1 })
        ]);
      }
      switch (transaction.type) {
        case PAYMENT_TYPE.MONTHLY_SUBSCRIPTION:
          expiredAt = moment().isBefore(subscription.expiredAt) ? moment(subscription.expiredAt).add(30, 'days').endOf('day').toDate() : moment().add(30, 'days').endOf('day').toDate();
          nextRecurringDate = moment().add(30, 'days').endOf('day').toDate();
          break;
        case PAYMENT_TYPE.YEARLY_SUBSCRIPTION:
          expiredAt = moment().isBefore(subscription.expiredAt) ? moment(subscription.expiredAt).add(365, 'days').endOf('day').toDate() : moment().add(365, 'days').endOf('day').toDate();
          nextRecurringDate = moment().add(365, 'days').endOf('day').toDate();
          break;
        default: break;
      }
      subscription.paymentGateway = transaction.paymentGateway;
      subscription.expiredAt = expiredAt;
      subscription.updatedAt = new Date();
      subscription.subscriptionType = subscriptionType;
      subscription.transactionId = transaction._id;
      subscription.nextRecurringDate = nextRecurringDate;
      subscription.status = SUBSCRIPTION_STATUS.ACTIVE;
      subscription.usedFreeSubscription = transaction.type === PAYMENT_TYPE.FREE_SUBSCRIPTION;
      await subscription.save();
      return;
    }
    // eslint-disable-next-line no-nested-ternary
    expiredAt = transaction.type === PAYMENT_TYPE.MONTHLY_SUBSCRIPTION
      ? moment().add(30, 'days').toDate()
      : transaction.type === PAYMENT_TYPE.YEARLY_SUBSCRIPTION
        ? moment().add(365, 'days').toDate() : moment().add(performer.durationFreeSubscriptionDays, 'days').toDate();
    const newSubscription = await this.SubscriptionModel.create({
      performerId: transaction.performerId,
      userId: transaction.sourceId,
      paymentGateway: transaction.paymentGateway,
      createdAt: new Date(),
      updatedAt: new Date(),
      expiredAt: new Date(expiredAt),
      subscriptionType,
      subscriptionId,
      meta: {},
      startRecurringDate: new Date(),
      nextRecurringDate: expiredAt,
      transactionId: transaction._id,
      status: SUBSCRIPTION_STATUS.ACTIVE,
      usedFreeSubscription: transaction.type === PAYMENT_TYPE.FREE_SUBSCRIPTION
    });
    await Promise.all([
      this.performerService.updateSubscriptionStat(newSubscription.performerId, 1),
      this.userService.increaseStats(newSubscription.userId, { 'stats.totalSubscriptions': 1 })
    ]);

    // notify subscription
    await this.queueEventService.publish(SUBSCRIPTION_CHANNEL, {
      channel: SUBSCRIPTION_CHANNEL,
      eventName: EVENT.CREATED,
      data: SubscriptionDto.fromModel(newSubscription)
    });

    // TODO - check subscription name
    await this.queueEventService.publish(NEW_SUBSCRIPTION_CHANNEL, {
      eventName: EVENT.CREATED,
      data: SubscriptionDto.fromModel(newSubscription)
    });
  }
}
