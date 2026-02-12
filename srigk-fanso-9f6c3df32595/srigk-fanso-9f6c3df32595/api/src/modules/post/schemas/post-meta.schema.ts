import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'postmetas'
})
export class PostMeta {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  postId: ObjectId;

  @Prop()
  key: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  value: any;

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

export type PostMetaDocument = HydratedDocument<PostMeta>;

export const PostMetaSchema = SchemaFactory.createForClass(PostMeta);

PostMetaSchema.index({
  postId: 1,
  key: 1
});
