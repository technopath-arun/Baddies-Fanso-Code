import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { SETTING_CHANNEL, SETTING_KEYS } from 'src/modules/settings/constants';
import { SettingDto } from 'src/modules/settings/dtos';
import { InjectModel } from '@nestjs/mongoose';
import { PaymentCard, PaymentCustomer, SubscriptionPlan } from '../schemas';

const PAYMENT_UPDATE_TOPIC = 'STRIPE_UPDATE_TOPIC';

@Injectable()
export class SettingsUpdatedListener {
  constructor(
    @InjectModel(PaymentCard.name) private readonly PaymentCardModel: Model<PaymentCard>,
    @InjectModel(PaymentCustomer.name) private readonly PaymentCustomerModel: Model<PaymentCustomer>,
    @InjectModel(SubscriptionPlan.name) private readonly SubscriptionPlanModel: Model<SubscriptionPlan>,

    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      SETTING_CHANNEL,
      PAYMENT_UPDATE_TOPIC,
      this.subscribe.bind(this)
    );
  }

  private async subscribe({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    const { key, value, oldValue } = event.data as SettingDto;
    if (event.eventName !== 'update') return;
    if (![
      SETTING_KEYS.PAYMENT_GATEWAY,
      SETTING_KEYS.STRIPE_PUBLISHABLE_KEY,
      SETTING_KEYS.STRIPE_SECRET_KEY
    ].includes(key)) {
      return;
    }
    if (`${value}` === `${oldValue}`) return;

    await this.PaymentCardModel.deleteMany({ paymentGateway: 'stripe' });
    await this.PaymentCustomerModel.deleteMany({});
    await this.SubscriptionPlanModel.deleteMany({});
  }
}
