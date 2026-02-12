import {
  Prop, Schema, SchemaFactory,
  raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'streams'
})
export class Stream {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  performerId: ObjectId;

  @Prop()
  type: string;

  @Prop({
    index: true
  })
  sessionId: string;

  @Prop({
    default: false,
    index: true
  })
  isStreaming: boolean;

  @Prop()
  lastStreamingTime: Date;

  @Prop({
    default: 0
  })
  streamingTime: number;

  @Prop(raw({
    members: { type: Number, default: 0 },
    likes: { type: Number, default: 0 }
  }))
  stats: {
    members: number;
    likes: number;
  };

  @Prop({
    default: false,
    index: true
  })
  isFree: boolean;

  @Prop({
    default: 0
  })
  price: number;

  @Prop()
  title: string;

  @Prop()
  description: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  conversationId: ObjectId;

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

export type StreamDocument = HydratedDocument<Stream>;

export const StreamSchema = SchemaFactory.createForClass(Stream);

StreamSchema.index({
  type: 1,
  conversationId: 1,
  isFree: 1
});

StreamSchema.index({
  isStreaming: 1,
  performerId: 1,
  isFree: 1
});

StreamSchema.index({
  performerId: 1,
  type: 1
});
