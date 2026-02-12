import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { UserService } from 'src/modules/user/services';
import { SUBSCRIPTION_CHANNEL } from 'src/modules/subscription/constants';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE, REF_SOURCE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_SUBSCRIPTION_NOTIFICATION = 'HANDLE_SUBSCRIPTION_NOTIFICATION';

@Injectable()
export class SubscriptionNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly userService: UserService
  ) {
    this.queueEventService.subscribe(
      SUBSCRIPTION_CHANNEL,
      HANDLE_SUBSCRIPTION_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (![EVENT.CREATED, EVENT.UPDATED].includes(eventName)) return;

    const subscription = event.data as any;
    // load user info and create notification
    const user = await this.userService.findById(subscription.userId);
    if (!user) return;
    const userDto = user.toPublicResponse();

    const message = `${user.name} ${eventName === EVENT.CREATED ? 'subscribed to your profile' : 'renewed his subscription'}`;
    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.SUBSCRIBE,
      action: eventName,
      userId: subscription.performerId,
      refSource: REF_SOURCE.PERFORMER,
      refId: subscription.performerId,
      createdBy: subscription.userId,
      title: 'Subscribed to your profile!',
      message,
      thumbnail: userDto.avatar || ''
    }, true);

    await this.queueEventService.publish(NOTIFICATION_CHANNEL, {
      eventName: EVENT.CREATED,
      channel: NOTIFICATION_CHANNEL,
      data: notification
    });
  }
}
