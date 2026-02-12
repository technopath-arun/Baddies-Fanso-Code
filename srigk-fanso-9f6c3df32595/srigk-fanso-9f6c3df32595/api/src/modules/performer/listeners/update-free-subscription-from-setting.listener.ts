import { Injectable } from '@nestjs/common';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import { SETTING_CHANNEL, SETTING_KEYS } from 'src/modules/settings/constants';
import { SettingDto } from 'src/modules/settings';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Performer, PerformerDocument } from '../schemas';

const PERFORMER_FREE_SUBSCRIPTION_SETTING_TOPIC = 'PERFORMER_FREE_SUBSCRIPTION_SETTING_TOPIC';

@Injectable()
export class UpdatePerformerFreeSubscriptionSettingListener {
  constructor(
    @InjectModel(Performer.name)
    private readonly PerformerModel: Model<PerformerDocument>,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      SETTING_CHANNEL,
      PERFORMER_FREE_SUBSCRIPTION_SETTING_TOPIC,
      this.handleUpdateStatus.bind(this)
    );
  }

  public async handleUpdateStatus({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== 'update') {
      return;
    }

    const setting: SettingDto = event.data;

    // TODO - fire event to update on model module instead?
    if (setting.key === SETTING_KEYS.FREE_SUBSCRIPTION_ENABLED) {
      await this.PerformerModel.updateMany({}, { isFreeSubscription: setting.value });
    }
    if (setting.key === SETTING_KEYS.FREE_SUBSCRIPTION_DURATION) {
      await this.PerformerModel.updateMany({}, { durationFreeSubscriptionDays: setting.value });
    }
  }
}
