import { Injectable } from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import {
  StringHelper, EntityNotFoundException, QueueMessageService
} from 'src/kernel';
import { UserDto } from 'src/modules/user/dtos';
import { EVENT } from 'src/kernel/constants';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { CategoryCreatePayload, CategoryUpdatePayload } from '../payloads';
import { PerformerCategoryDto } from '../dtos';
import { DELETE_CATEGORY_CHANNEL } from '../constants';
import { Category, CategoryDocument } from '../schemas';

@Injectable()
export class CategoryService {
  constructor(
    @InjectModel(Category.name) private readonly CategoryModel: Model<CategoryDocument>,

    private readonly queueEventService: QueueMessageService
  ) { }

  public async find(params: FilterQuery<Category>): Promise<PerformerCategoryDto[]> {
    const items = await this.CategoryModel.find(params);
    return items.map((item) => PerformerCategoryDto.fromModel(item));
  }

  public async findByIdOrSlug(id: string | ObjectId): Promise<PerformerCategoryDto> {
    const query = id instanceof ObjectId || StringHelper.isObjectId(id)
      ? { _id: id }
      : { slug: id };
    const model = await this.CategoryModel.findOne(query);
    return PerformerCategoryDto.fromModel(model);
  }

  public async generateSlug(name: string, id?: string | ObjectId): Promise<string> {
    // consider if need unique slug with type
    const slug = StringHelper.createAlias(name);
    const query = { slug } as any;
    if (id) {
      query._id = { $ne: id };
    }
    const count = await this.CategoryModel.countDocuments(query);
    if (!count) {
      return slug;
    }

    return this.generateSlug(`${slug}1`, id);
  }

  public async create(
    payload: CategoryCreatePayload,
    user?: UserDto
  ): Promise<PerformerCategoryDto> {
    const data = {
      ...payload,
      updatedAt: new Date(),
      createdAt: new Date()
    } as any;
    if (user) {
      data.createdBy = user._id;
      data.updatedBy = user._id;
    }

    data.slug = await this.generateSlug(payload.slug || payload.name);

    const category = await this.CategoryModel.create(data);
    return PerformerCategoryDto.fromModel(category);
  }

  public async update(
    id: string | ObjectId,
    payload: CategoryUpdatePayload,
    user?: UserDto
  ): Promise<PerformerCategoryDto> {
    const query = id instanceof ObjectId || StringHelper.isObjectId(id)
      ? { _id: id }
      : { slug: id };
    const model = await this.CategoryModel.findOne(query);
    if (!model) {
      throw new EntityNotFoundException();
    }

    model.name = payload.name;
    model.ordering = payload.ordering;
    model.description = payload.description;
    if (user) {
      model.updatedBy = user._id;
    }
    await model.save();
    return PerformerCategoryDto.fromModel(model);
  }

  public async delete(id: string | ObjectId): Promise<void> {
    const category = await this.findByIdOrSlug(id);
    if (!category) {
      throw new EntityNotFoundException();
    }
    await this.CategoryModel.deleteOne({ _id: id });
    // TODO = recheck channel name
    await this.queueEventService.publish(DELETE_CATEGORY_CHANNEL, {
      eventName: EVENT.DELETED,
      data: category
    });
  }
}
