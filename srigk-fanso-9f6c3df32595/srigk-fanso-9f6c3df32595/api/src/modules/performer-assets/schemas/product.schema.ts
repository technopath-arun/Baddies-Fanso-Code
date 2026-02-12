import {
  Prop, Schema, SchemaFactory,
  raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'performerproducts'
})
export class Product {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  performerId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  digitalFileId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  imageId: ObjectId;

  @Prop()
  name: string;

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
    default: 'physical'
  })
  type: string;

  @Prop({
    default: 'active'
  })
  status: string;

  @Prop({
    default: 0
  })
  price: number;

  @Prop({
    default: 0
  })
  stock: number;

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

export type ProductDocument = HydratedDocument<Product>;

export const ProductSchema = SchemaFactory.createForClass(Product);

ProductSchema.index({ performerId: 1, status: 1 });
