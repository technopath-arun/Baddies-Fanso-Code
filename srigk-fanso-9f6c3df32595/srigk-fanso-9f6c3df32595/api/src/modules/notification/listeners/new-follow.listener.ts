import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { UserService } from 'src/modules/user/services';
import { FOLLOW_CHANNEL } from 'src/modules/follow/constants';
import { FollowDto } from 'src/modules/follow/dtos/follow.dto';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE, REF_SOURCE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_FOLLOW_NOTIFICATION = 'HANDLE_FOLLOW_NOTIFICATION';

@Injectable()
export class FollowNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly userService: UserService
  ) {
    this.queueEventService.subscribe(
      FOLLOW_CHANNEL,
      HANDLE_FOLLOW_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (![EVENT.CREATED, EVENT.UPDATED].includes(eventName)) return;

    const follow = event.data as FollowDto;
    // load user info and create notification
    const user = await this.userService.findById(follow.followerId);
    if (!user) return;
    const userDto = user.toPublicResponse();

    const message = `${user.name} ${eventName === EVENT.CREATED ? 'followed you' : 'unfollowed you'}`;
    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.FOLLOW,
      action: eventName,
      userId: follow.followingId,
      refSource: REF_SOURCE.PERFORMER,
      refId: follow.followingId,
      createdBy: follow.followerId,
      title: `${eventName === EVENT.CREATED ? 'Followed' : 'Unfollowed'} you!`,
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
