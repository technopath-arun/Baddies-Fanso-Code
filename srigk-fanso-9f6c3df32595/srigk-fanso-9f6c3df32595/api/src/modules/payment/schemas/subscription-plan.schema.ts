import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'subscriptionplans'
})
export class SubscriptionPlan {
  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  performerId: ObjectId;

  @Prop({
    default: 'stripe'
  })
  paymentGateway: string;

  @Prop({
    // enum: ['free_subscription', 'monthly_subscription', 'yearly_subscription']
  })
  subscriptionType: string;

  @Prop({
    default: 0
  })
  price: number;

  @Prop()
  planId: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  metaData: Record<string, any>;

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

export type SubscriptionPlanDocument = HydratedDocument<SubscriptionPlan>;

export const SubscriptionPlanSchema = SchemaFactory.createForClass(SubscriptionPlan);

SubscriptionPlanSchema.index({
  performerId: 1,
  subscriptionType: 1,
  price: 1
});
