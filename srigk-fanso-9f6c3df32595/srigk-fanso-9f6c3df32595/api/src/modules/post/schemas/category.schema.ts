import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'postcategories'
})
export class PostCategory {
  @Prop({
    index: true
  })
  type: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  parentId: ObjectId;

  @Prop()
  title: string;

  @Prop({
    index: true
  })
  slug: string;

  @Prop()
  description: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  createdBy: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  updatedBy: ObjectId;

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

export type PostCategoryDocument = HydratedDocument<PostCategory>;

export const PostCategorySchema = SchemaFactory.createForClass(PostCategory);
