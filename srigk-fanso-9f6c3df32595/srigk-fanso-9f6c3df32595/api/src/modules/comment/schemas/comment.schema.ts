import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'comments'
})
export class Comment {
  @Prop()
  objectType: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  objectId: ObjectId;

  @Prop()
  content: String;

  @Prop({
    default: 0
  })
  totalReply: number;

  @Prop({
    default: 0
  })
  totalLike: number;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  recipientId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  createdBy: ObjectId;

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

export type CommentDocument = HydratedDocument<Comment>;

export const CommentSchema = SchemaFactory.createForClass(Comment);
CommentSchema.index({ objectId: 1, createdAt: -1 });

CommentSchema.index({ createdBy: 1, createdAt: -1 });
