import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'earnings'
})
export class Earning {
  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  transactionId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  userId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  performerId: ObjectId;

  // group of item and rename
  @Prop()
  sourceType: string;
  // from details of item

  @Prop({
    index: true
  })
  type: string;

  @Prop({
    default: 0
  })
  grossPrice: number;

  @Prop({
    default: 0
  })
  netPrice: number;

  @Prop({
    default: 0
  })
  siteCommission: number;

  @Prop({
    default: false
  })
  isPaid: boolean;

  @Prop()
  paymentGateway: string;

  @Prop()
  paidAt: Date;

  @Prop({
    default: true
  })
  isToken: boolean;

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

export type EarningDocument = HydratedDocument<Earning>;

export const EarningSchema = SchemaFactory.createForClass(Earning);

EarningSchema.index({ status: 1, createdAt: -1 });

EarningSchema.index({
  performerId: 1,
  type: 1,
  isToken: 1
});

EarningSchema.index({
  performerId: 1,
  type: 1,
  isToken: 1,
  createdAt: -1
});
