import {
  Prop, Schema, SchemaFactory,
  raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'purchaseditems'
})
export class TokenTransaction {
  @Prop()
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  sourceId: ObjectId;

  // user, model, etc...
  @Prop()
  target: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  targetId: ObjectId;

  @Prop()
  sessionId: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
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

  // pending, success, etc...
  @Prop({
    index: true
  })
  status: string;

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

export type TokenTransactionDocument = HydratedDocument<TokenTransaction>;

export const TokenTransactionSchema = SchemaFactory.createForClass(TokenTransaction);

TokenTransactionSchema.index({
  sourceId: 1,
  status: 1,
  createdAt: -1
});

// for payment check
TokenTransactionSchema.index({
  sourceId: 1,
  status: 1,
  targetId: 1
});
