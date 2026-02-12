import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';

export interface PaymentProduct {
  name: string;
  description: string;
  price: number;
  extraInfo: Record<string, any>;
  productType: string;
  productId: ObjectId;
  performerId: ObjectId;
  quantity: number;
  tokens: number;
}

export interface DigitalProductResponse {
  digitalFileUrl: string;
  digitalFileId: ObjectId;
  _id: ObjectId;
}

export class TokenTransactionDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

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
  sessionId: string;

  @Expose()
  type: string;

  @Expose()
  @Transform(({ obj }) => obj.products)
  products: PaymentProduct[];

  @Expose()
  totalPrice: number;

  @Expose()
  originalPrice: number;

  @Expose()
  status: string;

  @Expose()
  @Transform(({ obj }) => obj.digitalProducts)
  digitalProducts: DigitalProductResponse[];

  @Expose()
  shippingInfo: Record<string, any>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(TokenTransactionDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setSourceInfo(source) {
    if (!source) this.sourceInfo = null;
    else this.sourceInfo = typeof source.toPublicResponse === 'function' ? source.toPublicResponse() : source;
  }

  setPerformerInfo(performer: PerformerDto) {
    if (!performer) this.performerInfo = null;
    else this.performerInfo = performer.toSearchResponse();
  }

  toResponse(includePrivateInfo = false): Record<string, any> {
    const publicInfo = {
      _id: this._id,
      sourceId: this.sourceId,
      source: this.source,
      sourceInfo: this.sourceInfo,
      performerId: this.performerId,
      performerInfo: this.performerInfo,
      target: this.target,
      targetId: this.targetId,
      sessionId: this.sessionId,
      type: this.type,
      products: this.products,
      totalPrice: this.totalPrice,
      originalPrice: this.originalPrice,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };

    const privateInfo = { shippingInfo: this.shippingInfo };
    if (!includePrivateInfo) {
      return publicInfo;
    }

    return {
      ...publicInfo,
      ...privateInfo
    };
  }
}
