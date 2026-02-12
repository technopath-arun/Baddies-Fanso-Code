import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class SubscriptionPlanDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  paymentGateway: string;

  @Expose()
  subscriptionType: string;

  @Expose()
  price: number;

  @Expose()
  planId: string;

  @Expose()
  @Transform(({ obj }) => obj.metaData)
  metaData: Record<string, any>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(SubscriptionPlanDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }
}
