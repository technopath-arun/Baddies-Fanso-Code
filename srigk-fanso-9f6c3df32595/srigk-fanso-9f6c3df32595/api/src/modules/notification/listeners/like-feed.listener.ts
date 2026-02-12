import { Injectable } from '@nestjs/common';
import { truncate } from 'lodash';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { FeedService } from 'src/modules/feed/services';
import { REACTION, REACTION_CHANNEL, REACTION_TYPE } from 'src/modules/reaction/constants';
import { ReactionDto } from 'src/modules/reaction/dtos/reaction.dto';
import { UserService } from 'src/modules/user/services';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE, REF_SOURCE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_LIKE_FEED_NOTIFICATION = 'HANDLE_LIKE_FEED_NOTIFICATION';

@Injectable()
export class LikeFeedNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly feedService: FeedService,
    private readonly userService: UserService
  ) {
    this.queueEventService.subscribe(
      REACTION_CHANNEL,
      HANDLE_LIKE_FEED_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    const reaction = event.data as ReactionDto;
    if (eventName !== EVENT.CREATED || reaction.action !== REACTION.LIKE || reaction.objectType !== REACTION_TYPE.FEED) return;

    const feed = await this.feedService.findById(reaction.objectId);
    if (!feed) return;

    const user = await this.userService.findById(reaction.createdBy);
    if (!user) return;
    const message = `${user.name} liked your post: ${truncate(feed.text, { length: 50 })}`;
    const userDto = user.toPublicResponse();

    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.REACT,
      action: reaction.action,
      userId: feed.fromSourceId,
      refSource: REF_SOURCE.FEED,
      refId: reaction.objectId,
      createdBy: reaction.createdBy,
      title: 'Liked your post',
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
