import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'notificationmessages'
})
export class NotificationMessage {
  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  conversationId: ObjectId;

  @Prop({
    default: 0
  })
  totalNotReadMessage: number; // TODO - rename me

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  recipientId: ObjectId;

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

export type NotificationMessageDocument = HydratedDocument<NotificationMessage>;

export const NotificationMessageSchema = SchemaFactory.createForClass(NotificationMessage);

NotificationMessageSchema.index({
  recipientId: 1,
  conversationId: 1,
  totalNotReadMessage: 1
});
