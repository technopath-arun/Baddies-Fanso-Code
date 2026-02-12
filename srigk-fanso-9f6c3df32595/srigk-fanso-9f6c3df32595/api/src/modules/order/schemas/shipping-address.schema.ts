import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'shippingaddresses'
})
export class ShippingAddress {
  @Prop({
    default: 'user'
  })
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  sourceId: ObjectId;

  @Prop()
  name: string;

  @Prop()
  country: string;

  @Prop()
  state: string;

  @Prop()
  city: string;

  @Prop()
  district: string;

  @Prop()
  ward: string;

  @Prop()
  streetNumber: string;

  @Prop()
  streetAddress: string;

  @Prop()
  zipCode: string;

  @Prop()
  description: string;

  @Prop({
    type: Date,
    default: Date.now
  })
  createdAt: Date;

  @Prop({
    type: Date,
    default: Date.now
  })
  updatedAt: Date;
}

export type ShippingAddressDocument = HydratedDocument<ShippingAddress>;

export const ShippingAddressSchema = SchemaFactory.createForClass(ShippingAddress);

ShippingAddressSchema.index({ sourceId: 1, createdAt: -1 });
