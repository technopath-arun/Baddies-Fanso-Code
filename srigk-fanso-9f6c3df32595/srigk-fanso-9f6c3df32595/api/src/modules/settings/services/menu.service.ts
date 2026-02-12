import { Injectable, NotFoundException } from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import { PageableData } from 'src/kernel';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { MenuDto } from '../dtos';
import { MenuCreatePayload, MenuSearchRequestPayload, MenuUpdatePayload } from '../payloads';
import { Menu } from '../schemas';

@Injectable()
export class MenuService {
  constructor(
    @InjectModel(Menu.name) private readonly MenuModel: Model<Menu>
  ) { }

  public async checkOrdering(ordering: number, id?: string | ObjectId): Promise<number> {
    const query: FilterQuery<Menu> = { ordering };
    if (id) {
      query._id = { $ne: id };
    }
    const count = await this.MenuModel.countDocuments(query);
    if (!count) {
      return ordering;
    }
    return this.checkOrdering(ordering + 1, id);
  }

  public async findById(id: string | ObjectId): Promise<MenuDto> {
    const menu = await this.MenuModel.findById(id);
    return MenuDto.fromModel(menu);
  }

  public async create(payload: MenuCreatePayload): Promise<MenuDto> {
    const data = {
      ...payload,
      updatedAt: new Date(),
      createdAt: new Date()
    };
    data.ordering = await this.checkOrdering(payload.ordering || 0);
    const menu = await this.MenuModel.create(data);
    return MenuDto.fromModel(menu);
  }

  public async update(
    id: string | ObjectId,
    payload: MenuUpdatePayload
  ): Promise<MenuDto> {
    const menu = await this.findById(id);
    if (!menu) {
      throw new NotFoundException();
    }

    const data: FilterQuery<Menu> = {
      ...payload,
      updatedAt: new Date()
    } as any;
    data.ordering = await this.checkOrdering(payload.ordering || 0, menu._id);
    await this.MenuModel.updateOne({ _id: id }, data);
    return this.findById(id);
  }

  public async delete(id: string | ObjectId): Promise<boolean> {
    const menu = await this.findById(id);
    if (!menu) {
      throw new NotFoundException('Menu not found');
    }
    await this.MenuModel.deleteOne({ _id: id });
    return true;
  }

  // TODO - define category DTO
  public async search(
    req: MenuSearchRequestPayload
  ): Promise<PageableData<MenuDto>> {
    const query = {} as any;
    if (req.q) {
      query.$or = [
        {
          title: { $regex: req.q }
        }
      ];
    }
    if (req.section) {
      query.section = req.section;
    }
    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy || 'ordering']: req.sort || 1
      };
    }
    const [data, total] = await Promise.all([
      this.MenuModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.MenuModel.countDocuments(query)
    ]);

    return {
      data: data.map((item) => MenuDto.fromModel(item)),
      total
    };
  }

  public async userSearch(
    req: MenuSearchRequestPayload
  ): Promise<PageableData<Partial<MenuDto>>> {
    const query: FilterQuery<Menu> = {
      public: true
    };
    if (req.section) {
      query.section = req.section;
    }
    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy || 'ordering']: req.sort || 1
      };
    }
    const [data, total] = await Promise.all([
      this.MenuModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.MenuModel.countDocuments(query)
    ]);

    return {
      data: data.map((item) => MenuDto.fromModel(item).toPublic()),
      total
    };
  }

  public async getPublicMenus() {
    return this.MenuModel.find({
      public: true
    })
      .sort({ ordering: 1 });
  }
}
