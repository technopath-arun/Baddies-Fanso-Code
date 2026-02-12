import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';
import { STATUS } from 'src/kernel/constants';

@Schema({
  collection: 'feeds'
})
export class Feed {
  @Prop({
    index: true
  })
  type: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  fromSourceId: ObjectId;

  @Prop()
  fromSource: string;

  @Prop()
  title: string;

  @Prop({
    index: true,
    unique: true,
    lowercase: true,
    trim: true,
    sparse: true
  })
  slug: string;

  @Prop({
    index: true
  })
  text: string;

  @Prop()
  pollDescription: string;

  @Prop({
    type: [{
      type: MongooseSchema.Types.ObjectId
    }]
  })
  fileIds: ObjectId[];

  @Prop({
    type: [{
      type: MongooseSchema.Types.ObjectId
    }]
  })
  pollIds: ObjectId[];

  @Prop()
  pollExpiredAt: Date;

  @Prop()
  streamingScheduled: Date;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  teaserId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  thumbnailId: ObjectId;

  @Prop({
    default: STATUS.ACTIVE,
    index: true
  })
  status: string;

  @Prop({
    default: false
  })
  isPinned: boolean;

  @Prop()
  pinnedAt: Date;

  @Prop({
    default: 0
  })
  totalLike: number;

  @Prop({
    default: 0
  })
  totalComment: number;

  @Prop({
    default: false
  })
  isSale: boolean;

  @Prop({
    default: 0
  })
  price: number;

  @Prop({
    default: false
  })
  isSchedule: boolean;

  @Prop()
  scheduleAt: Date;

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

export type FeedDocument = HydratedDocument<Feed>;

export const FeedSchema = SchemaFactory.createForClass(Feed);

FeedSchema.index({
  text: 1
});

FeedSchema.index({
  status: 1,
  fromSourceId: 1
});
FeedSchema.index({
  isSchedule: 1,
  scheduleAt: 1
});
