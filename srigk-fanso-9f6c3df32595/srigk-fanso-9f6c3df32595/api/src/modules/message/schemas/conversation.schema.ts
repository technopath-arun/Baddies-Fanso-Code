import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'conversations'
})
export class Conversation {
  @Prop()
  type: string;

  @Prop()
  name: string;

  @Prop()
  lastMessage: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  lastSenderId: ObjectId;

  @Prop()
  lastMessageCreatedAt: Date;

  @Prop({
    type: [{
      source: String,
      sourceId: MongooseSchema.Types.ObjectId
    }],
    _id: false,
    index: true
  })
  recipients: Array<{ source: string; sourceId: MongooseSchema.Types.ObjectId }>;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  meta: Record<string, any>;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  streamId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  performerId: ObjectId;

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

export type ConversationDocument = HydratedDocument<Conversation>;

export const ConversationSchema = SchemaFactory.createForClass(Conversation);

ConversationSchema.index({ type: 1, performerId: 1 });
