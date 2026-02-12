import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class PerformerPaymentGatewaySettingDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  key: string;

  @Expose()
  @Transform(({ obj }) => obj.value)
  value: Record<string, any>;

  @Expose()
  status: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(PerformerPaymentGatewaySettingDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }
}
