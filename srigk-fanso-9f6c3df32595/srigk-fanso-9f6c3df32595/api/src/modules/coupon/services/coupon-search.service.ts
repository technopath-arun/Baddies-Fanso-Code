import { Injectable } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { PageableData } from 'src/kernel';
import { InjectModel } from '@nestjs/mongoose';
import { CouponSearchRequestPayload } from '../payloads';
import { CouponDto } from '../dtos';
import { Coupon } from '../schemas';

@Injectable()
export class CouponSearchService {
  constructor(
    @InjectModel(Coupon.name) private readonly CouponModel: Model<Coupon>
  ) { }

  public async search(
    req: CouponSearchRequestPayload
  ): Promise<PageableData<CouponDto>> {
    const query: FilterQuery<Coupon> = {};
    if (req.q) {
      query.$or = [
        {
          name: { $regex: req.q }
        },
        {
          code: { $regex: req.q }
        }
      ];
    }
    if (req.status) {
      query.status = req.status;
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
      this.CouponModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.CouponModel.countDocuments(query)
    ]);

    return {
      data: data.map((item) => CouponDto.fromModel(item)),
      total
    };
  }
}
