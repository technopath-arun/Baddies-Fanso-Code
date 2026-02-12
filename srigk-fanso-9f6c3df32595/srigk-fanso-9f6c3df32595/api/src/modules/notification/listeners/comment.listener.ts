import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { truncate } from 'lodash';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { COMMENT_CHANNEL, OBJECT_TYPE } from 'src/modules/comment/contants';
import { CommentDto } from 'src/modules/comment/dtos/comment.dto';
import { FeedService } from 'src/modules/feed/services';
import { UserService } from 'src/modules/user/services';
import { VideoService } from 'src/modules/performer-assets/services';
import { PerformerService } from 'src/modules/performer/services';
import { MailerService } from 'src/modules/mailer';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE, REF_SOURCE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_COMMENT_NOTIFICATION = 'HANDLE_COMMENT_NOTIFICATION';

@Injectable()
export class CommentNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly userService: UserService,
    private readonly feedService: FeedService,
    private readonly videoService: VideoService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    private readonly mailerService: MailerService
  ) {
    this.queueEventService.subscribe(
      COMMENT_CHANNEL,
      HANDLE_COMMENT_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (![EVENT.CREATED].includes(eventName)) return;

    const comment = event.data as CommentDto;

    // load user info and create notification
    const user = await this.userService.findById(comment.createdBy);
    const performer = await this.performerService.findById(comment.recipientId);
    if (!user) return;
    let object = null;
    if (comment.objectType === OBJECT_TYPE.FEED) {
      object = await this.feedService.findById(comment.objectId);
    } else if (comment.objectType === OBJECT_TYPE.VIDEO) {
      object = await this.videoService.findById(comment.objectId);
    }
    if (!object) return;
    let link = '#';
    switch (comment.objectType) {
      case OBJECT_TYPE.FEED:
        // eslint-disable-next-line no-case-declarations
        link = `${process.env.USER_URL}/post/${comment.objectId}`;
        break;
      case OBJECT_TYPE.VIDEO:
        // eslint-disable-next-line no-case-declarations
        link = `${process.env.USER_URL}/video/${comment.objectId}`;
        break;
      default:
        break;
    }
    const userDto = user.toPublicResponse();

    const message = `${userDto.name} commented on your ${comment.objectType === OBJECT_TYPE.FEED ? 'post' : 'video'}: ${truncate(object?.text || object?.title, { length: 50 })}`;
    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.COMMENT,
      action: eventName,
      userId: comment.objectType === OBJECT_TYPE.FEED ? object.fromSourceId : object.performerId,
      refSource: comment.objectType === OBJECT_TYPE.FEED ? REF_SOURCE.FEED : REF_SOURCE.VIDEO,
      refId: comment.objectId,
      createdBy: comment.createdBy,
      title: `Commented on your ${comment.objectType === OBJECT_TYPE.FEED ? 'post' : 'video'}`,
      message,
      thumbnail: userDto.avatar || ''
    }, true);

    await this.queueEventService.publish(NOTIFICATION_CHANNEL, {
      eventName: EVENT.CREATED,
      channel: NOTIFICATION_CHANNEL,
      data: notification
    });

    performer?.email && await this.mailerService.send({
      subject: 'New comment',
      to: performer?.email,
      data: {
        contentType: comment.objectType,
        userName: user?.name || user?.username,
        link,
        performerName: performer?.name || performer?.username
      },
      template: 'performer-comment-content'
    });
  }
}
