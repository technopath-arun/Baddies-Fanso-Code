import { Injectable } from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import {
  StringHelper, EntityNotFoundException, QueueMessageService
} from 'src/kernel';
import { UserDto } from 'src/modules/user/dtos';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { toObjectId } from 'src/kernel/helpers/string.helper';
import { CategoryCreatePayload, CategoryUpdatePayload } from '../payloads';
import { POST_CATEGORY_CHANNEL, CATEGORY_EVENTS } from '../constants';
import { PostCategory } from '../schemas';
import { CategoryDto } from '../dtos';

@Injectable()
export class CategoryService {
  constructor(
    @InjectModel(PostCategory.name) private readonly CategoryModel: Model<PostCategory>,
    private readonly queueEventService: QueueMessageService
  ) { }

  public async findByIdOrSlug(id: string | ObjectId): Promise<CategoryDto> {
    const query = id instanceof ObjectId || StringHelper.isObjectId(id)
      ? { _id: id }
      : { slug: id };
    const model = await this.CategoryModel.findOne(query);
    return CategoryDto.fromModel(model);
  }

  public async generateSlug(type: string, title: string, id?: string | ObjectId) {
    // consider if need unique slug with post type
    const slug = StringHelper.createAlias(title);
    const query = { slug, type } as any;
    if (id) {
      query._id = { $ne: id };
    }
    const count = await this.CategoryModel.countDocuments(query);
    if (!count) {
      return slug;
    }

    return this.generateSlug(type, `${slug}1`, id);
  }

  public async create(
    payload: CategoryCreatePayload,
    user?: UserDto
  ): Promise<CategoryDto> {
    const data: FilterQuery<PostCategory> = {
      ...payload,
      updatedAt: new Date(),
      createdAt: new Date()
    };
    if (user) {
      data.createdBy = user._id;
      data.updatedBy = user._id;
    }

    if (payload.parentId) {
      const parent = await this.CategoryModel.findOne({ _id: payload.parentId });
      if (!parent) {
        throw new EntityNotFoundException('Parent category not found!');
      }
    }

    data.slug = await this.generateSlug(payload.type, payload.slug || payload.title);

    const category = await this.CategoryModel.create(data);
    // TODO - fire event?
    return category;
  }

  public async update(id: string | ObjectId, payload: CategoryUpdatePayload, user?: UserDto): Promise<CategoryDto> {
    const category = await this.CategoryModel.findById(id);
    if (!category) {
      throw new EntityNotFoundException();
    }

    category.title = payload.title;
    category.description = payload.description;
    if (payload.parentId && category.parentId && payload.parentId.toString() !== category.parentId.toString()) {
      const parent = await this.CategoryModel.findOne({ _id: payload.parentId });
      if (!parent) {
        throw new EntityNotFoundException('Parent category not found!');
      }
      // TODO - check for the tree
    }
    category.parentId = payload.parentId ? toObjectId(payload.parentId) : null;
    if (user) {
      category.updatedBy = user._id;
    }
    await category.save();
    // TODO - emit event for category update
    return category;
  }

  public async delete(id: string | ObjectId): Promise<void> {
    const category = await this.findByIdOrSlug(id);
    if (!category) {
      // should log?
      throw new EntityNotFoundException();
    }
    await this.CategoryModel.deleteOne({ _id: id });
    await this.queueEventService.publish(POST_CATEGORY_CHANNEL, {
      eventName: CATEGORY_EVENTS.DELETED,
      data: category
    });
    // TODO - fire event for category, then related data will be deleted?
    // remove sub categories
    if (category.parentId) {
      const children = await this.CategoryModel.find({ parentId: category._id });
      await children.reduce(async (cb, subCat) => {
        await cb;
        await this.delete(subCat._id);
        return Promise.resolve();
      }, Promise.resolve());
    }
  }
}
