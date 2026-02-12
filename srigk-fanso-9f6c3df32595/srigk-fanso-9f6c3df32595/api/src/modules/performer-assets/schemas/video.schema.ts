import {
  Prop, Schema, SchemaFactory,
  raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'performervideos'
})
export class Video {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  performerId: ObjectId;

  @Prop({
    type: [{
      type: MongooseSchema.Types.ObjectId,
      index: true
    }]
  })
  participantIds: ObjectId[];

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  fileId: ObjectId;

  @Prop()
  type: string;

  @Prop()
  title: string;

  @Prop({
    type: String,
    index: true,
    unique: true,
    lowercase: true,
    trim: true,
    sparse: true
  })
  slug: string;

  @Prop()
  description: string;

  @Prop({
    default: 'active'
  })
  status: string;

  @Prop({
    type: [{
      type: String
    }],
    index: true
  })
  tags: string[];

  @Prop({
    default: false
  })
  isSchedule: boolean;

  @Prop()
  scheduledAt: Date;

  @Prop({
    default: false
  })
  isSale: boolean;

  @Prop({
    default: 0
  })
  price: number;

  @Prop()
  processing: boolean;

  @Prop()
  teaserProcessing: boolean;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  thumbnailId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  teaserId: ObjectId;

  @Prop(raw({
    likes: {
      type: Number,
      default: 0
    },
    bookmarks: {
      type: Number,
      default: 0
    },
    comments: {
      type: Number,
      default: 0
    },
    views: {
      type: Number,
      default: 0
    }
  }))
  stats: {
    likes: number;
    bookmarks: number;
    comments: number;
    views: number;
  };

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

export type VideoDocument = HydratedDocument<Video>;

export const VideoSchema = SchemaFactory.createForClass(Video);

VideoSchema.index({ performerId: 1, status: 1 });
