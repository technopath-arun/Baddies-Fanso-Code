import {
  Prop, Schema, SchemaFactory,
  raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'performergalleries'
})
export class Gallery {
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
  title: string;

  @Prop({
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
    default: 0
  })
  price: number;

  @Prop({
    default: false
  })
  isSale: boolean;

  @Prop({
    default: 0
  })
  numOfItems: number;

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
    type: MongooseSchema.Types.ObjectId
  })
  coverPhotoId: ObjectId;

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

export type GalleryDocument = HydratedDocument<Gallery>;

export const GallerySchema = SchemaFactory.createForClass(Gallery);

GallerySchema.index({ performerId: 1, status: 1, numOfItems: 1 });
