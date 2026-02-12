import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'scheduled-streaming-notifications'
})
export class ScheduledStreamNotification {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  feedId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  performerId: ObjectId;

  @Prop({
    index: -1
  })
  scheduledAt: Date;

  @Prop({
    index: true,
    default: false
  })
  notified: boolean;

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

export type ScheduledStreamNotificationDocument = HydratedDocument<ScheduledStreamNotification>;

export const ScheduledStreamNotificationSchema = SchemaFactory.createForClass(ScheduledStreamNotification);
