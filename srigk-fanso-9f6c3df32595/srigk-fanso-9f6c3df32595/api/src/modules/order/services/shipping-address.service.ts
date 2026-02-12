import {
  Injectable,
  ForbiddenException
} from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { UserDto } from 'src/modules/user/dtos';
import { EntityNotFoundException, SearchRequest, PageableData } from 'src/kernel';
import { ObjectId } from 'mongodb';
import { InjectModel } from '@nestjs/mongoose';
import {
  AddressBodyPayload
} from '../payloads';
import { ShippingAddressDto } from '../dtos';
import { ShippingAddress } from '../schemas';

@Injectable()
export class ShippingAddressService {
  constructor(
    @InjectModel(ShippingAddress.name) private readonly ShippingAddressModel: Model<ShippingAddress>
  ) { }

  public async findById(id: string | ObjectId): Promise<ShippingAddressDto> {
    const model = await this.ShippingAddressModel.findById(id);
    return ShippingAddressDto.fromModel(model);
  }

  public async findOneByUser(id: string, user: UserDto): Promise<ShippingAddressDto> {
    const data = await this.findById(id);
    if (`${data.sourceId}` !== `${user._id}`) throw new ForbiddenException();
    return data;
  }

  public async create(
    payload: AddressBodyPayload,
    user: UserDto
  ): Promise<ShippingAddressDto> {
    const data = {
      ...payload,
      source: 'user',
      sourceId: user._id,
      updatedAt: new Date(),
      createdAt: new Date()
    };
    const model = await this.ShippingAddressModel.create(data);
    return ShippingAddressDto.fromModel(model);
  }

  public async update(
    id: string,
    payload: AddressBodyPayload,
    user: UserDto
  ): Promise<ShippingAddressDto> {
    const address = await this.ShippingAddressModel.findById(id);
    if (!address) {
      throw new EntityNotFoundException();
    }
    if (`${address.sourceId}` !== `${user._id}`) throw new ForbiddenException();
    await this.ShippingAddressModel.updateOne({ _id: id }, payload);
    return this.findById(id);
  }

  public async delete(
    id: string,
    user: UserDto
  ): Promise<boolean> {
    const address = await this.ShippingAddressModel.findById(id);
    if (!address) {
      throw new EntityNotFoundException();
    }
    if (`${address.sourceId}` !== `${user._id}`) throw new ForbiddenException();
    await this.ShippingAddressModel.deleteOne({ _id: id });
    return true;
  }

  public async search(
    req: SearchRequest,
    user: UserDto
  ): Promise<PageableData<any>> {
    const query: FilterQuery<ShippingAddress> = {
      sourceId: user._id
    };
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      const searchValue = { $regex: regexp };
      query.$or = [
        { name: searchValue }
      ];
    }
    let sort: Record<string, SortOrder> = {
      createdAt: -1
    };
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.ShippingAddressModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.ShippingAddressModel.countDocuments(query)
    ]);
    return {
      data: data.map((item) => ShippingAddressDto.fromModel(item)),
      total
    };
  }
}
