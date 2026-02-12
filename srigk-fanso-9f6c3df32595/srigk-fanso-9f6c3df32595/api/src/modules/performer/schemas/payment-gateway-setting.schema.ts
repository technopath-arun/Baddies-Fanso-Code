import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'performerpaymentgatewaysettings'
})
export class PaymentGatewaySetting {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  performerId: ObjectId | MongooseSchema.Types.ObjectId;

  @Prop()
  key: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  value: Record<string, any>;

  @Prop()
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

export type PaymentGatewaySettingDocument = HydratedDocument<PaymentGatewaySetting>;

export const PaymentGatewaySettingSchema = SchemaFactory.createForClass(PaymentGatewaySetting);

PaymentGatewaySettingSchema.index({
  performerId: 1,
  key: 1
});
