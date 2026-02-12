import {
  Injectable,
  NotFoundException
} from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import {
  StringHelper,
  EntityNotFoundException,
  QueueMessageService,
  QueueEvent
} from 'src/kernel';
import { UserDto } from 'src/modules/user/dtos';
import { isObjectId } from 'src/kernel/helpers/string.helper';
import { FileService } from 'src/modules/file/services';
import { FileDto } from 'src/modules/file';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { PostDto } from '../dtos';
import { PostCreatePayload, PostUpdatePayload } from '../payloads';
import { POST_CATEGORY_CHANNEL, CATEGORY_EVENTS } from '../constants';
import { Post, PostMeta } from '../schemas';

@Injectable()
export class PostService {
  constructor(
    @InjectModel(Post.name) private readonly PostModel: Model<Post>,
    @InjectModel(PostMeta.name) private readonly PostMetaModel: Model<PostMeta>,
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      POST_CATEGORY_CHANNEL,
      'HANDLE_POST_CATEGORY',
      this.categoryChangeUpdater.bind(this)
    );
  }

  // public async find(params: any): Promise<PostDto[]> {
  //   return this.PostModel.find(params);
  // }

  public async findByIdOrSlug(id: string | ObjectId): Promise<PostDto> {
    const query: FilterQuery<Post> = id instanceof ObjectId || StringHelper.isObjectId(id)
      ? { _id: id }
      : { slug: id };
    const item = await this.PostModel.findOne(query);
    return PostDto.fromModel(item);
  }

  public async generateSlug(title: string, id?: string | ObjectId) {
    // consider if need unique slug with post type
    const slug = StringHelper.createAlias(title);
    const query = { slug } as any;
    if (id) {
      query._id = { $ne: id };
    }
    const count = await this.PostModel.countDocuments(query);
    if (!count) {
      return slug;
    }

    return this.generateSlug(`${slug}1`, id);
  }

  public async checkOrdering(ordering: number, id?: string | ObjectId) {
    const query = { ordering } as any;
    if (id) {
      query._id = { $ne: id };
    }
    const count = await this.PostModel.countDocuments(query);
    if (!count) {
      return ordering;
    }
    return this.checkOrdering(ordering + 1, id);
  }

  public async create(
    payload: PostCreatePayload,
    user?: UserDto
  ): Promise<PostDto> {
    const data: FilterQuery<Post> = {
      ...payload,
      updatedAt: new Date(),
      createdAt: new Date()
    };
    if (user && !data.authorId) {
      data.authorId = user._id;
    }
    data.slug = await this.generateSlug(payload.slug || payload.title);
    data.ordering = await this.checkOrdering(payload.ordering || 0);
    const post = await this.PostModel.create(data);
    if (payload.meta && Array.isArray(payload.meta)) {
      await payload.meta.reduce(async (cb, metaData) => {
        await cb;
        this.PostMetaModel.create({
          ...metaData,
          postId: post._id
        });
        return Promise.resolve();
      }, Promise.resolve());
    }

    return PostDto.fromModel(post);
  }

  public async update(
    id: string | ObjectId,
    payload: PostUpdatePayload,
    user?: UserDto
  ): Promise<PostDto> {
    const post = await this.PostModel.findById(id);
    if (!post) {
      throw new NotFoundException();
    }

    // TODO - check logical here
    post.title = payload.title;
    post.content = payload.content;
    post.shortDescription = payload.shortDescription;
    payload.slug
      && post.set('slug', await this.generateSlug(payload.slug, post._id));
    payload.status && post.set('status', payload.status);
    payload.image && post.set('image', payload.image);
    payload.ordering
      && post.set(
        'ordering',
        await this.checkOrdering(payload.ordering, post._id)
      );
    user && post.set('updatedBy', user._id);
    post.set('updatedAt', new Date());
    await post.save();

    // update meta data if have
    if (payload.meta && Array.isArray(payload.meta)) {
      await payload.meta.reduce(async (cb, metaData) => {
        await cb;
        await this.PostModel.updateOne(
          {
            _id: post._id
          },
          {
            postId: post._id,
            key: metaData.key,
            value: metaData.value
          }
        );
        return Promise.resolve();
      }, Promise.resolve());
    }
    return PostDto.fromModel(post);
  }

  public async delete(id: string | ObjectId): Promise<boolean> {
    const post = await this.findByIdOrSlug(id);
    if (!post) {
      throw new NotFoundException();
    }
    await this.PostModel.deleteOne({ _id: post._id });
    await this.PostMetaModel.deleteOne({ postId: post._id });

    return true;
  }

  public async adminGetDetails(id: string): Promise<PostDto> {
    const [post, meta] = await Promise.all([
      this.PostModel.findById(id),
      this.PostMetaModel.find({ postId: id })
    ]);
    // TODO - populate data hook?
    if (!post) {
      throw new EntityNotFoundException();
    }
    const dto = PostDto.fromModel(post);
    dto.meta = meta;
    return dto;
  }

  public async getPublic(id: string): Promise<PostDto> {
    const post = await this.findByIdOrSlug(id);
    // TODO - map details from meta data
    if (!post || post.status !== 'published') {
      throw new EntityNotFoundException();
    }

    let image = post.image as any;
    if (isObjectId(post.image)) {
      const file = await this.fileService.findById(post.image);
      if (file) {
        image = FileDto.fromModel(file).toPublicResponse({
          canView: true
        });
      }
    }

    // author name, category info, etc...

    const dto = PostDto.fromModel(post);
    dto.image = image;
    return dto;
  }

  private async categoryChangeUpdater({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== CATEGORY_EVENTS.DELETED) {
      return;
    }

    // TODO - check if need to convert string to ObjectId
    const categoryId = event.data._id;
    await this.PostModel.updateMany(
      {
        categoryIds: categoryId
      },
      {
        $pull: {
          categoryIds: categoryId,
          categorySearchIds: categoryId
        }
      }
    );
  }
}
