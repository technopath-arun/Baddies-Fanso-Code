import { Injectable } from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import { PageableData } from 'src/kernel';
import { InjectModel } from '@nestjs/mongoose';
import { CategorySearchRequestPayload } from '../payloads';
import { PerformerCategoryDto } from '../dtos';
import { Category, CategoryDocument } from '../schemas';

@Injectable()
export class CategorySearchService {
  constructor(
    @InjectModel(Category.name) private readonly CategoryModel: Model<CategoryDocument>
  ) { }

  // TODO - define category DTO
  public async search(
    req: CategorySearchRequestPayload
  ): Promise<PageableData<PerformerCategoryDto>> {
    const query: FilterQuery<Category> = {};
    if (req.q) {
      query.$or = [
        {
          name: { $regex: req.q }
        }
      ];
    }
    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.CategoryModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.CategoryModel.countDocuments(query)
    ]);

    return {
      data: data.map((d) => PerformerCategoryDto.fromModel(d)),
      total
    };
  }
}
