import { Injectable } from '@nestjs/common';
import { truncate } from 'lodash';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { COMMENT_CHANNEL, OBJECT_TYPE } from 'src/modules/comment/contants';
import { CommentDto } from 'src/modules/comment/dtos/comment.dto';
import { CommentService } from 'src/modules/comment/services/comment.service';
import { FeedService } from 'src/modules/feed/services';
import { PerformerDto } from 'src/modules/performer/dtos';
import { PerformerService } from 'src/modules/performer/services';
import { UserDto } from 'src/modules/user/dtos';
import { UserService } from 'src/modules/user/services';
import { VideoService } from 'src/modules/performer-assets/services';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE, REF_SOURCE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_COMMENT_REPLIED_NOTIFICATION = 'HANDLE_COMMENT_REPLIED_NOTIFICATION';

@Injectable()
export class CommentReplyNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly userService: UserService,
    private readonly performerService: PerformerService,
    private readonly feedService: FeedService,
    private readonly videoService: VideoService,
    private readonly commnentService: CommentService
  ) {
    this.queueEventService.subscribe(
      COMMENT_CHANNEL,
      HANDLE_COMMENT_REPLIED_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (![EVENT.CREATED].includes(eventName)) return;

    const comment = event.data as CommentDto;
    if (comment.objectType !== OBJECT_TYPE.COMMENT) return;

    // support 1 level and parent is feed only
    const parentComment = await this.commnentService.findById(comment.objectId);
    if (comment.createdBy.toString() === parentComment.createdBy.toString()) return;

    // load user info and create notification
    const user = await this.userService.findById(comment.createdBy);
    let dto;
    if (!user) {
      const performer = await this.performerService.findById(comment.createdBy);
      if (!performer) return;
      dto = new PerformerDto().toResponse();
    } else {
      dto = new UserDto();
    }

    let parent = null;
    if (parentComment.objectType === OBJECT_TYPE.FEED) {
      parent = await this.feedService.findById(parentComment.objectId);
    } else if (parentComment.objectType === OBJECT_TYPE.VIDEO) {
      parent = await this.videoService.findById(parentComment.objectId);
    }
    if (!parent) return;

    const message = `${dto.name} commented on your ${parent.objectType === OBJECT_TYPE.FEED ? 'post' : 'video'}: ${truncate(parent?.text || parent?.title, { length: 50 })}`;
    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.COMMENT,
      action: eventName,
      userId: parent.fromSourceId || parent.performerId,
      refSource: parent.objectType === OBJECT_TYPE.FEED ? REF_SOURCE.FEED : REF_SOURCE.VIDEO,
      refId: parent._id,
      createdBy: comment.createdBy,
      title: `Commented on your ${parent.objectType === OBJECT_TYPE.FEED ? 'post' : 'video'}`,
      message,
      thumbnail: dto.avatar || ''
    }, true);
    await this.queueEventService.publish(NOTIFICATION_CHANNEL, {
      eventName: EVENT.CREATED,
      channel: NOTIFICATION_CHANNEL,
      data: notification
    });
  }
}
