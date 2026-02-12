import { Injectable } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { PageableData } from 'src/kernel';
import { InjectModel } from '@nestjs/mongoose';
import { AdminSearch, UserSearch } from '../payloads';
import { Post } from '../schemas';
import { PostDto } from '../dtos';

@Injectable()
export class PostSearchService {
  constructor(
    @InjectModel(Post.name) private readonly PostModel: Model<Post>
  ) { }

  // TODO - define post DTO
  public async adminSearch(req: AdminSearch): Promise<PageableData<PostDto>> {
    const query: FilterQuery<Post> = {};

    if (req.status) {
      query.status = req.status;
    }
    if (req.q) {
      query.$or = [
        {
          title: { $regex: req.q }
        }
      ];
    }

    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'updatedAt']: req.sort
    } as any;
    const [data, total] = await Promise.all([
      this.PostModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PostModel.countDocuments(query)
    ]);

    // if (data.length) {
    //   const authorIds = data.map((p) => p.authorId);
    //   if (authorIds.length) {
    //     const authors = await this.userService.findByIds(authorIds);
    //     // TODO - load users here
    //   }
    // }

    return {
      data: data.map((model) => PostDto.fromModel(model)),
      total
    };
  }

  public async userSearch(req: UserSearch): Promise<PageableData<PostDto>> {
    const query: FilterQuery<Post> = {
      status: 'published'
    };
    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'updatedAt']: req.sort
    };
    const [data, total] = await Promise.all([
      this.PostModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PostModel.countDocuments(query)
    ]);
    return {
      data: data.map((model) => PostDto.fromModel(model)),
      total
    };
  }
}
