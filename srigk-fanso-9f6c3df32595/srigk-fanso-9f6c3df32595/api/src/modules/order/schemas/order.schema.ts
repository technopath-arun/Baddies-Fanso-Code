import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'orders'
})
export class Order {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  transactionId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  performerId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  userId: ObjectId;

  @Prop()
  orderNumber: string;

  @Prop()
  shippingCode: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  productId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  productInfo: Record<string, any>;

  @Prop({
    default: 1
  })
  unitPrice: number;

  @Prop({
    default: 1
  })
  quantity: number;

  @Prop({
    default: 1
  })
  totalPrice: number;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  deliveryAddressId: ObjectId;

  @Prop()
  deliveryAddress: string;

  @Prop({
    index: true
  })
  deliveryStatus: string;

  @Prop()
  userNote: string;

  @Prop()
  phoneNumber: string;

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

export type OrderDocument = HydratedDocument<Order>;

export const OrderSchema = SchemaFactory.createForClass(Order);
