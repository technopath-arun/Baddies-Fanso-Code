import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class PaymentCardDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  source: string;

  @Expose()
  @Transform(({ obj }) => obj.sourceId)
  sourceId: ObjectId;

  @Expose()
  paymentGateway: string;

  @Expose()
  isProduction: boolean;

  @Expose()
  customerId: string;

  @Expose()
  holderName: string;

  @Expose()
  last4Digits: string;

  @Expose()
  brand: string;

  @Expose()
  month: string;

  @Expose()
  year: string;

  // card id, card token,...
  @Expose()
  token: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(PaymentCardDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }
}
