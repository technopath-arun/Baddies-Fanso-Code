import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'follows'
})
export class Follow {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  followerId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  followingId: ObjectId;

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

export type FollowDocument = HydratedDocument<Follow>;

export const FollowSchema = SchemaFactory.createForClass(Follow);

FollowSchema.index({
  followerId: 1,
  followingId: 1
});
