import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'notitcations'
})

export class Notification {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
    userId: ObjectId | MongooseSchema.Types.ObjectId;

  @Prop()
  type: string; // performer, video...

  @Prop()
  action: string; // like, dislike...

  @Prop()
  title: string;

  @Prop()
  message: string;

  @Prop()
  thumbnail: string;

  @Prop()
  refSource: string;

  @Prop()
  refId: MongooseSchema.Types.ObjectId;

  @Prop({
    type: Boolean,
    default: false
  })
  read: Boolean;

  @Prop()
  readAt: Date;

  @Prop()
  createdBy: MongooseSchema.Types.ObjectId;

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

export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
