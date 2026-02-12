import {
  Injectable,
  NotFoundException,
  ConflictException,
  NotAcceptableException
} from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import { StringHelper } from 'src/kernel';
import * as moment from 'moment';
import { InjectModel } from '@nestjs/mongoose';
import { PaymentService } from 'src/modules/payment/services';
import { ObjectId } from 'mongodb';
import { CouponCreatePayload, CouponUpdatePayload } from '../payloads';
import { CouponDto } from '../dtos';
import { Coupon } from '../schemas';

@Injectable()
export class CouponService {
  constructor(
    @InjectModel(Coupon.name) private readonly CouponModel: Model<Coupon>,
    private readonly paymentTransactionService: PaymentService
  ) { }

  public async findByIdOrCode(id: string | ObjectId): Promise<CouponDto> {
    const query = id instanceof ObjectId || StringHelper.isObjectId(id)
      ? { _id: id }
      : { code: id };
    const coupon = await this.CouponModel.findOne(query as any);
    if (!coupon) return null;
    return CouponDto.fromModel(coupon);
  }

  public async checkExistingCode(code: string, id?: string | ObjectId) {
    const query: FilterQuery<Coupon> = { code };
    if (id) {
      query._id = { $ne: id };
    }
    const count = await this.CouponModel.countDocuments(query);

    return count > 0;
  }

  public async create(payload: CouponCreatePayload): Promise<CouponDto> {
    const data = {
      ...payload,
      expiredDate: new Date(payload.expiredDate),
      updatedAt: new Date(),
      createdAt: new Date()
    };
    const existedCode = await this.checkExistingCode(payload.code);
    if (existedCode) {
      throw new ConflictException('Coupon code was existed, please add another one');
    }

    const coupon = await this.CouponModel.create(data);
    return CouponDto.fromModel(coupon);
  }

  public async update(
    id: string | ObjectId,
    payload: CouponUpdatePayload
  ): Promise<any> {
    const coupon = await this.findByIdOrCode(id);
    if (!coupon) {
      throw new NotFoundException();
    }
    const existedCode = await this.checkExistingCode(payload.code, id);
    if (existedCode) {
      throw new ConflictException('Coupon code was existed, please add another one');
    }

    const data = {
      ...payload,
      expiredDate: new Date(payload.expiredDate),
      updatedAt: new Date()
    } as any;
    await this.CouponModel.updateOne({ _id: id }, data);
    return { updated: true };
  }

  public async delete(id: string | ObjectId): Promise<boolean> {
    const coupon = await this.findByIdOrCode(id);
    if (!coupon) {
      // should log?
      throw new NotFoundException('Coupon was not found');
    }
    await this.CouponModel.deleteOne({ _id: id });
    return true;
  }

  public async applyCoupon(
    code: string,
    userId: string | ObjectId
  ): Promise<CouponDto> {
    const coupon = await this.findByIdOrCode(code);
    if (!coupon) {
      throw new NotFoundException('Invalid coupon code');
    }
    if (moment().isAfter(coupon.expiredDate)) {
      throw new NotAcceptableException('Coupon was expired');
    }
    if (coupon.numberOfUses <= 0) {
      throw new NotAcceptableException('Coupon was reached the limit of using');
    }
    const usedCoupon = await this.checkUsedCoupon(code, userId);
    if (usedCoupon) {
      throw new NotAcceptableException('You used to use this coupon');
    }
    return CouponDto.fromModel(coupon);
  }

  public async checkUsedCoupon(
    code: string,
    userId: string | ObjectId
  ): Promise<boolean> {
    return this.paymentTransactionService.isUsedCouponCode(userId, code);
  }

  public async updateNumberOfUses(couponId: string | ObjectId) {
    await this.CouponModel.updateOne({ _id: couponId }, { $inc: { numberOfUses: -1 } });
  }
}
