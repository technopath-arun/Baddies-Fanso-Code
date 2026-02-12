import { CouponDto } from 'src/modules/coupon/dtos';
import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserDto } from 'src/modules/user/dtos';

export interface PaymentProduct {
  name: string;
  description: string;
  price: number;
  extraInfo: any;
  productType: string;
  productId: ObjectId;
  performerId: ObjectId;
  quantity: number;
}

export class PaymentTransactionDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  paymentGateway: string;

  @Expose()
  sourceInfo: Record<string, any>;

  @Expose()
  source: string;

  @Expose()
  @Transform(({ obj }) => obj.sourceId)
  sourceId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  performerInfo: Partial<PerformerDto>;

  @Expose()
  target: string;

  @Expose()
  @Transform(({ obj }) => obj.targetId)
  targetId: ObjectId;

  @Expose()
  type: string;

  @Expose()
  @Transform(({ obj }) => obj.products)
  products: PaymentProduct[];

  @Expose()
  @Transform(({ obj }) => obj.paymentResponseInfo)
  paymentResponseInfo: Record<string, any>;

  @Expose()
  invoiceId: string;

  @Expose()
  stripeClientSecret: string;

  @Expose()
  totalPrice: number;

  @Expose()
  originalPrice: number;

  @Expose()
  @Transform(({ obj }) => obj.couponInfo)
  couponInfo: Partial<CouponDto>;

  @Expose()
  status: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(PaymentTransactionDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setSourceInfo(sourceInfo: UserDto | PerformerDto) {
    if (!sourceInfo) this.sourceInfo = null;
    else this.sourceInfo = sourceInfo.toPublicResponse();
  }

  setPerformerInfo(performer: PerformerDto) {
    if (!performer) this.performerInfo = null;
    else this.performerInfo = performer.toSearchResponse();
  }

  toResponse(includePrivateInfo = false): Partial<PaymentTransactionDto> {
    const publicInfo = {
      _id: this._id,
      paymentGateway: this.paymentGateway,
      sourceId: this.sourceId,
      source: this.source,
      sourceInfo: this.sourceInfo,
      performerId: this.performerId,
      performerInfo: this.performerInfo,
      target: this.target,
      targetId: this.targetId,
      type: this.type,
      products: this.products,
      totalPrice: this.totalPrice,
      originalPrice: this.originalPrice,
      couponInfo: this.couponInfo,
      status: this.status,
      stripeClientSecret: this.stripeClientSecret,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };

    const privateInfo = {
      paymentResponseInfo: this.paymentResponseInfo,
      invoiceId: this.invoiceId
    };
    if (!includePrivateInfo) {
      return publicInfo;
    }

    return {
      ...publicInfo,
      ...privateInfo
    };
  }
}
