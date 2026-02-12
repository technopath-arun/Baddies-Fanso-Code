import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { REACTION, REACTION_CHANNEL, REACTION_TYPE } from 'src/modules/reaction/constants';
import { ReactionDto } from 'src/modules/reaction/dtos/reaction.dto';
import { UserService } from 'src/modules/user/services';
import { VideoService } from 'src/modules/performer-assets/services';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE, REF_SOURCE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_LIKE_VIDEO_NOTIFICATION = 'HANDLE_LIKE_VIDEO_NOTIFICATION';

@Injectable()
export class LikeVideoNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly videoService: VideoService,
    private readonly userService: UserService
  ) {
    this.queueEventService.subscribe(
      REACTION_CHANNEL,
      HANDLE_LIKE_VIDEO_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    const reaction = event.data as ReactionDto;
    if (eventName !== EVENT.CREATED || reaction.action !== REACTION.LIKE || reaction.objectType !== REACTION_TYPE.VIDEO) return;

    const video = await this.videoService.findById(reaction.objectId);
    if (!video) return;

    const user = await this.userService.findById(reaction.createdBy);
    if (!user) return;
    const message = `${user.name} liked your video: ${video.title}`;
    const userDto = user.toPublicResponse();

    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.REACT,
      action: reaction.action,
      userId: video.performerId,
      refSource: REF_SOURCE.VIDEO,
      refId: reaction.objectId,
      createdBy: reaction.createdBy,
      title: 'Liked your video',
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
