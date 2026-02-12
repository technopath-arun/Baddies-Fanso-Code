import {
  Prop, Schema, SchemaFactory,
  raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'paymenttransactions'
})
export class PaymentTransaction {
  @Prop({
    index: true
  })
  paymentGateway: string;

  // user, model, etc...
  @Prop()
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  sourceId: ObjectId;

  // user, model, etc...
  @Prop()
  target: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  targetId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  performerId: ObjectId;

  // subscription, store, etc...
  @Prop()
  type: string;

  @Prop({
    type: [{
      type: raw({
        name: String,
        description: String,
        price: Number,
        productType: String,
        productId: MongooseSchema.Types.ObjectId,
        quantity: Number,
        tokens: Number,
        extraInfo: MongooseSchema.Types.Mixed
      })
    }],
    _id: false
  })
  products: Array<Record<string, any>>;

  @Prop({
    default: 0
  })
  totalPrice: number;

  @Prop({
    default: 0
  })
  originalPrice: number;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  paymentResponseInfo: Record<string, any>;

  @Prop()
  invoiceId: string;

  @Prop()
  stripeClientSecret: string;

  @Prop({
    index: true
  })
  status: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  couponInfo: Record<string, any>;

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

export type PaymentTransactionDocument = HydratedDocument<PaymentTransaction>;

export const PaymentTransactionSchema = SchemaFactory.createForClass(PaymentTransaction);

PaymentTransactionSchema.index({
  sourceId: 1,
  status: 1,
  createdAt: -1
});

PaymentTransactionSchema.index({
  sourceId: 1,
  type: 1,
  performerId: 1,
  createdAt: -1
});
