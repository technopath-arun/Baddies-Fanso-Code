import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { PageableData } from 'src/kernel/common';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { UserDto } from '../dtos';
import { UserSearchRequestPayload } from '../payloads';
import { ROLE_ADMIN, STATUS_ACTIVE } from '../constants';
import { User, UserDocument } from '../schemas/user.schema';

@Injectable()
export class UserSearchService {
  constructor(
    @InjectModel(User.name) private readonly UserModel: Model<UserDocument>
  ) { }

  // TODO - should create new search service?
  public async search(
    req: UserSearchRequestPayload
  ): Promise<PageableData<Partial<UserDto>>> {
    const query = {} as any;
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          name: { $regex: regexp }
        },
        {
          username: { $regex: regexp }
        }
      ];
    }
    if (req.verifiedEmail && typeof req.verifiedEmail === 'boolean') {
      query.verifiedEmail = req.verifiedEmail;
    }
    if (req.role) {
      query.roles = { $in: [req.role] };
    }
    if (req.status) {
      query.status = req.status;
    }
    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.UserModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.UserModel.countDocuments(query)
    ]);
    return {
      data: data.map((item) => UserDto.fromModel(item).toResponse(true)),
      total
    };
  }

  public async performerSearch(
    req: UserSearchRequestPayload
  ): Promise<PageableData<Partial<UserDto>>> {
    const query = {
      status: STATUS_ACTIVE,
      roles: { $ne: ROLE_ADMIN }
    } as any;
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          name: { $regex: regexp }
        },
        {
          username: { $regex: regexp }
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
      this.UserModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.UserModel.countDocuments(query)
    ]);

    return {
      data: data.map((user) => UserDto.fromModel(user).toResponse()),
      total
    };
  }

  public async findIdsByKeyword(ids: string[] | ObjectId[], q = ''): Promise<UserDto[]> {
    const query: Record<string, any> = {
      _id: {
        $in: ids
      }
    };
    if (q) {
      const regexp = new RegExp(q.toLowerCase(), 'i');
      query.$or = [
        {
          name: { $regex: regexp }
        },
        {
          username: { $regex: regexp }
        }
      ];
    }

    const models = await this.UserModel.find(query).limit(50);
    return models.map((item) => UserDto.fromModel(item));
  }

  public async searchByKeyword(
    req: UserSearchRequestPayload
  ): Promise<any> {
    const query = {} as any;
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          name: { $regex: regexp }
        },
        {
          username: { $regex: regexp }
        }
      ];
    }
    const data = await this.UserModel.find(query).lean().limit(20);
    return data;
  }
}
