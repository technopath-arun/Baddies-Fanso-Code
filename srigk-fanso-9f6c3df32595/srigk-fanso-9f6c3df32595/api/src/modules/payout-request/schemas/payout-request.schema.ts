import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'payoutrequests'
})
export class PayoutRequest {
  @Prop()
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  sourceId: ObjectId;

  @Prop({
    default: 'stripe'
  })
  paymentAccountType: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  paymentAccountInfo: Record<string, any>;

  @Prop()
  requestNote: string;

  @Prop()
  adminNote: string;

  @Prop({
    index: true,
    enum: ['pending', 'approved', 'rejected', 'done'],
    default: 'pending'
  })
  status: string;

  @Prop({
    default: 0
  })
  requestTokens: number;

  @Prop({
    default: 1
  })
  tokenConversionRate: number;

  @Prop()
  payoutId: string;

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

export type PayoutRequestDocument = HydratedDocument<PayoutRequest>;

export const PayoutRequestSchema = SchemaFactory.createForClass(PayoutRequest);

PayoutRequestSchema.index({
  sourceId: 1,
  status: 1,
  createdAt: -1
});
