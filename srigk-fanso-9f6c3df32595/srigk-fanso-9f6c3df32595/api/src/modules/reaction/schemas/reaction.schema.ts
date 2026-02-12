import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'reacts'
})
export class React {
  @Prop({
    default: 'like',
    index: true
  })
  action: string;

  @Prop({
    default: 'video',
    index: true
  })
  objectType: string;

  @Prop({
    index: true,
    type: MongooseSchema.Types.ObjectId
  })
  objectId: ObjectId;

  @Prop({
    index: true,
    type: MongooseSchema.Types.ObjectId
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

export type ReactDocument = HydratedDocument<React>;

export const ReactSchema = SchemaFactory.createForClass(React);

ReactSchema.index({
  objectType: 1,
  action: 1,
  createdBy: 1
});

ReactSchema.index({
  objectId: 1,
  createdBy: 1
});

ReactSchema.index({
  objectId: 1,
  action: 1,
  createdBy: 1
});
