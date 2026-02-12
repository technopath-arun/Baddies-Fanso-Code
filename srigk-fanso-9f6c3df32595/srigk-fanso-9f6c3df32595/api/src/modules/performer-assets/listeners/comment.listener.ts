import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import { COMMENT_CHANNEL, OBJECT_TYPE } from 'src/modules/comment/contants';
import { EVENT } from 'src/kernel/constants';
import { CommentService } from 'src/modules/comment/services/comment.service';
import { VideoService } from '../services/video.service';
import { GalleryService, ProductService } from '../services';

const COMMENT_ASSETS_TOPIC = 'COMMENT_ASSETS_TOPIC';

@Injectable()
export class CommentAssetsListener {
  constructor(
    @Inject(forwardRef(() => CommentService))
    private readonly commentService: CommentService,
    private readonly queueEventService: QueueMessageService,
    private readonly videoService: VideoService,
    private readonly productService: ProductService,
    private readonly galleryService: GalleryService
  ) {
    this.queueEventService.subscribe(
      COMMENT_CHANNEL,
      COMMENT_ASSETS_TOPIC,
      this.handleComment.bind(this)
    );
  }

  public async handleComment({ data: event }: QueueEvent<Record<string, any>>) {
    if (![EVENT.CREATED, EVENT.DELETED].includes(event.eventName)) {
      return;
    }
    const { objectId, objectType } = event.data;
    if (objectType === OBJECT_TYPE.VIDEO) {
      await this.videoService.increaseComment(
        objectId,
        event.eventName === EVENT.CREATED ? 1 : -1
      );
    }
    if (objectType === OBJECT_TYPE.PRODUCT) {
      await this.productService.updateCommentStats(
        objectId,
        event.eventName === EVENT.CREATED ? 1 : -1
      );
    }
    if (objectType === OBJECT_TYPE.GALLERY) {
      await this.galleryService.increaseCommentStats(
        objectId,
        event.eventName === EVENT.CREATED ? 1 : -1
      );
    }
    if (objectType === OBJECT_TYPE.COMMENT) {
      const comment = await this.commentService.findById(objectId);
      if (comment) {
        await this.handleComment({
          channel: COMMENT_CHANNEL,
          eventName: event.eventName,
          // TODO - it is incorrect, need to recheck and restructure
          data: comment
        });
      }
    }
  }
}
