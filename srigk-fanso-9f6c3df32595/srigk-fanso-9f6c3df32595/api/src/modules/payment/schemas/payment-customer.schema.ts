import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'paymentcustomers'
})
export class PaymentCustomer {
  @Prop({
    default: 'user'
  })
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  sourceId: ObjectId;

  @Prop({
    default: 'stripe'
  })
  paymentGateway: string;

  @Prop({
    default: false
  })
  isProduction: boolean;

  @Prop()
  customerId: string;

  @Prop()
  name: string;

  @Prop()
  email: string;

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

export type PaymentCustomerDocument = HydratedDocument<PaymentCustomer>;

export const PaymentCustomerSchema = SchemaFactory.createForClass(PaymentCustomer);
