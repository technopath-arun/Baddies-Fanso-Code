import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { UserDto } from 'src/modules/user/dtos';
import { DELETE_PERFORMER_CHANNEL } from 'src/modules/performer/constants';
import { DELETE_USER_CHANNEL } from 'src/modules/user/constants';
import { FeedService } from 'src/modules/feed/services';
import { GalleryService, VideoService } from 'src/modules/performer-assets/services';
import { InjectModel } from '@nestjs/mongoose';
import { COMMENT_CHANNEL } from '../contants';
import { CommentDto } from '../dtos/comment.dto';
import { Comment } from '../schemas/comment.schema';

const DELETE_PERFORMER_COMMENT_TOPIC = 'DELETE_PERFORMER_COMMENT_TOPIC';
const DELETE_USER_COMMENT_TOPIC = 'DELETE_USER_COMMENT_TOPIC';

@Injectable()
export class DeleteUserListener {
  constructor(
    @InjectModel(Comment.name) private readonly CommentModel: Model<Comment>,
    @Inject(forwardRef(() => FeedService))
    private readonly feedService: FeedService,
    @Inject(forwardRef(() => VideoService))
    private readonly videoService: VideoService,
    @Inject(forwardRef(() => GalleryService))
    private readonly galleryService: GalleryService,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETE_PERFORMER_CHANNEL,
      DELETE_PERFORMER_COMMENT_TOPIC,
      this.handleDeletePerformer.bind(this)
    );
    this.queueEventService.subscribe(
      DELETE_USER_CHANNEL,
      DELETE_USER_COMMENT_TOPIC,
      this.handleDeleteUser.bind(this)
    );
  }

  private async deleteVideos(performerId) {
    let offset = 0;
    const limit = 10;
    let hasRows = false;
    do {
      // eslint-disable-next-line no-await-in-loop
      const items = await this.videoService.findAllByPerformerId(performerId, {
        limit,
        offset
      });
      if (!items.length) {
        hasRows = true;
        break;
      }
      offset += 1;
      const objectIds = items.map((item) => item._id);
      if (objectIds.length) {
        // eslint-disable-next-line no-await-in-loop
        await this.CommentModel.deleteMany({
          objectId: { $in: objectIds }
        });
      }
    } while (hasRows);
  }

  private async deleteGalleries(performerId) {
    let offset = 0;
    const limit = 10;
    let hasRows = false;
    do {
      // eslint-disable-next-line no-await-in-loop
      const items = await this.galleryService.findAllByPerformerId(performerId, {
        limit,
        offset
      });
      if (!items.length) {
        hasRows = true;
        break;
      }
      offset += 1;
      const objectIds = items.map((item) => item._id);
      if (objectIds.length) {
        // eslint-disable-next-line no-await-in-loop
        await this.CommentModel.deleteMany({
          objectId: { $in: objectIds }
        });
      }
    } while (hasRows);
  }

  private async deleteFeeds(performerId) {
    let offset = 0;
    const limit = 10;
    let hasRows = true;
    do {
      // eslint-disable-next-line no-await-in-loop
      const items = await this.feedService.findAllByPerformerId(performerId, {
        limit,
        offset
      });
      if (!items.length) {
        hasRows = true;
        break;
      }
      offset += 1;
      const objectIds = items.map((item) => item._id);
      if (objectIds.length) {
        // eslint-disable-next-line no-await-in-loop
        await this.CommentModel.deleteMany({
          objectId: { $in: objectIds }
        });
      }
    } while (hasRows);
  }

  private async handleDeletePerformer({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const performer = event.data as UserDto;

    await this.CommentModel.deleteMany({ objectId: performer._id });
    await this.CommentModel.deleteMany({ createdBy: performer._id });
    await this.deleteFeeds(performer._id);
    await this.deleteVideos(performer._id);
    await this.deleteGalleries(performer._id);
  }

  private async handleDeleteUser({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const user = event.data as UserDto;

    let hasItems = true;
    const offset = 0;
    const limit = 10;
    do {
      // eslint-disable-next-line no-await-in-loop
      const comments = await this.CommentModel
        .find({ createdBy: user._id })
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(offset)
        .lean();
      if (!comments) {
        hasItems = false;
        break;
      }

      // eslint-disable-next-line no-await-in-loop
      await comments.reduce(async (cb, comment) => {
        await cb;
        await this.CommentModel.deleteOne({ _id: comment._id });
        await this.queueEventService.publish(
          COMMENT_CHANNEL,
          {
            channel: COMMENT_CHANNEL,
            eventName: EVENT.DELETED,
            data: CommentDto.fromModel(comment)
          }
        );
        return Promise.resolve();
      }, Promise.resolve());
    } while (hasItems);
  }
}
