import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

import { SUBSCRIPTION_STATUS } from '../constants';

@Schema({
  collection: 'usersubscriptions'
})
export class Subscription {
  @Prop({
    index: true,
    default: 'monthly'
  })
  subscriptionType: string;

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

  @Prop({
    index: true
  })
  subscriptionId: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  transactionId: ObjectId;

  @Prop({
    default: 'ccbill'
  })
  paymentGateway: string;

  @Prop({
    default: SUBSCRIPTION_STATUS.CREATED,
    index: true
  })
  status: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  meta: Record<string, any>;

  @Prop()
  startRecurringDate: Date;

  @Prop()
  nextRecurringDate: Date;

  @Prop()
  expiredAt: Date;

  @Prop({
    default: false
  })
  usedFreeSubscription: boolean;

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

export type SubscriptionDocument = HydratedDocument<Subscription>;

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);

SubscriptionSchema.index({
  performerId: 1,
  status: 1
});

SubscriptionSchema.index({
  performerId: 1,
  userId: 1
});

SubscriptionSchema.index({
  userId: 1,
  status: 1
});
