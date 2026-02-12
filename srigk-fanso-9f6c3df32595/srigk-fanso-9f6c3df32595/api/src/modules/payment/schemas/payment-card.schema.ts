import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'paymentcards'
})
export class PaymentCard {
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
  holderName: string;

  @Prop()
  last4Digits: string;

  @Prop()
  brand: string;

  @Prop()
  month: string;

  @Prop()
  year: string;

  // card id, card token,...
  @Prop()
  token: string;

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

export type PaymentCardDocument = HydratedDocument<PaymentCard>;

export const PaymentCardSchema = SchemaFactory.createForClass(PaymentCard);

PaymentCardSchema.index({
  sourceId: 1,
  customerId: 1,
  paymentGateway: 1,
  isProduction: 1,
  last4Digits: 1,
  year: 1,
  month: 1,
  brand: 1
});
