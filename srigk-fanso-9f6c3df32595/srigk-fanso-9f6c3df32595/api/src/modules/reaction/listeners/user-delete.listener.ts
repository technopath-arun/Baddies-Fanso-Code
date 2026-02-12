import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { UserDto } from 'src/modules/user/dtos';
import { DELETE_PERFORMER_CHANNEL } from 'src/modules/performer/constants';
import { DELETE_USER_CHANNEL } from 'src/modules/user/constants';
import { FeedService } from 'src/modules/feed/services';
import { InjectModel } from '@nestjs/mongoose';
import { GalleryService, ProductService, VideoService } from 'src/modules/performer-assets/services';
import { React } from '../schemas/reaction.schema';

const DELETE_PERFORMER_REACTION_TOPIC = 'DELETE_PERFORMER_REACTION_TOPIC';
const DELETE_USER_REACTION_TOPIC = 'DELETE_USER_REACTION_TOPIC';

@Injectable()
export class DeletePerformerReactionListener {
  constructor(
    @InjectModel(React.name) private readonly ReactionModel: Model<React>,
    private readonly queueEventService: QueueMessageService,
    @Inject(forwardRef(() => FeedService))
    private readonly feedService: FeedService,
    @Inject(forwardRef(() => ProductService))
    private readonly productService: ProductService,
    @Inject(forwardRef(() => VideoService))
    private readonly videoService: VideoService,
    @Inject(forwardRef(() => GalleryService))
    private readonly galleryService: GalleryService
  ) {
    this.queueEventService.subscribe(
      DELETE_PERFORMER_CHANNEL,
      DELETE_PERFORMER_REACTION_TOPIC,
      this.handleDeletePerformer.bind(this)
    );
    this.queueEventService.subscribe(
      DELETE_USER_CHANNEL,
      DELETE_USER_REACTION_TOPIC,
      this.handleDeleteUser.bind(this)
    );
  }

  private async deleteProducts(performerId) {
    let offset = 0;
    const limit = 10;
    let hasRows = false;
    do {
      // eslint-disable-next-line no-await-in-loop
      const items = await this.productService.findAllByPerformerId(performerId, {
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
        await this.ReactionModel.deleteMany({
          objectId: { $in: objectIds }
        });
      }
    } while (hasRows);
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
        await this.ReactionModel.deleteMany({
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
        await this.ReactionModel.deleteMany({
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
        await this.ReactionModel.deleteMany({
          objectId: { $in: objectIds }
        });
      }
    } while (hasRows);
  }

  private async handleDeletePerformer({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const performer = event.data as UserDto;
    await this.ReactionModel.deleteMany({
      objectId: performer._id
    });
    await this.deleteProducts(performer._id);
    await this.deleteVideos(performer._id);
    await this.deleteGalleries(performer._id);
    await this.deleteFeeds(performer._id);
  }

  private async handleDeleteUser({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const user = event.data as UserDto;
    await this.ReactionModel.deleteMany({
      createdBy: user._id
    });
  }
}
