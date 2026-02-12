import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class ShippingAddressDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  source: string;

  @Expose()
  @Transform(({ obj }) => obj.sourceId)
  sourceId: ObjectId;

  @Expose()
  name: string;

  @Expose()
  country: string;

  @Expose()
  state: string;

  @Expose()
  city: string;

  @Expose()
  district: string;

  @Expose()
  ward: string;

  @Expose()
  streetNumber: string;

  @Expose()
  streetAddress: string;

  @Expose()
  zipCode: string;

  @Expose()
  description: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(ShippingAddressDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  public getAddressText() {
    return `${this.name.toUpperCase()} - ${this.streetNumber || ''} ${this.streetAddress || ''} ${this.ward || ''} ${this.district || ''} ${this.city || ''} ${this.state || ''} ${this.zipCode || ''}, ${this.country}`;
  }
}
