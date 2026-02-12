import * as mongoose from 'mongoose';
import {
  GROUP_CHAT, OFFLINE, PRIVATE_CHAT, PUBLIC_CHAT
} from 'src/modules/stream/constant';

import {
  Prop, Schema, SchemaFactory, raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'performers'
})
export class Performer {
  @Prop()
  name: string;

  @Prop()
  firstName: string;

  @Prop()
  lastName: string;

  @Prop({
    index: true,
    unique: true,
    trim: true,
    // uniq if not null
    sparse: true
  })
  username: string;

  @Prop({
    index: true,
    unique: true,
    lowercase: true,
    trim: true,
    // uniq if not null
    sparse: true
  })
  email: string;

  @Prop({
    default: false,
    index: true
  })
  verifiedEmail: boolean;

  @Prop()
  phone: string;

  @Prop()
  phoneCode: string; // international code prefix

  @Prop({
    default: 'active',
    index: true
  })
  status: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  avatarId: ObjectId;

  @Prop()
  avatarPath: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  coverId: ObjectId;

  @Prop()
  coverPath: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  idVerificationId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  documentVerificationId: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  welcomeVideoId: ObjectId;

  @Prop()
  welcomeVideoPath: string;

  @Prop({
    default: false
  })
  activateWelcomeVideo: boolean;

  @Prop()
  dateOfBirth: Date;

  @Prop()
  bodyType: string;

  @Prop({
    default: false
  })
  verifiedAccount: boolean;

  @Prop({
    default: false,
    index: true
  })
  verifiedDocument: boolean;

  @Prop()
  gender: string;

  @Prop()
  country: string;

  @Prop()
  city: string;

  @Prop()
  state: string;

  @Prop()
  zipcode: string;

  @Prop()
  address: string;

  @Prop({
    type: [{
      type: String,
      _id: false
    }]
  })
  languages: string[];

  @Prop({
    type: [{
      type: mongoose.Schema.Types.ObjectId,
      _id: false,
      index: true
    }]
  })
  categoryIds: Array<ObjectId>;

  @Prop()
  height: string;

  @Prop()
  weight: string;

  @Prop()
  bio: string;

  @Prop()
  eyes: string;

  @Prop()
  hair: string;

  @Prop()
  butt: string;

  @Prop()
  ethnicity: string;

  @Prop()
  sexualOrientation: string;

  @Prop({
    default: true,
    index: true
  })
  isFreeSubscription: boolean;

  @Prop({
    default: 1
  })
  durationFreeSubscriptionDays: number;

  @Prop({
    default: 2.95
  })
  monthlyPrice: number;

  @Prop({
    default: 2.95
  })
  yearlyPrice: number;

  @Prop({
    default: 1
  })
  publicChatPrice: number;

  @Prop(raw({
    likes: {
      type: Number,
      default: 0
    },
    subscribers: {
      type: Number,
      default: 0
    },
    followers: {
      type: Number,
      default: 0
    },
    views: {
      type: Number,
      default: 0
    },
    totalVideos: {
      type: Number,
      default: 0
    },
    totalPhotos: {
      type: Number,
      default: 0
    },
    totalGalleries: {
      type: Number,
      default: 0
    },
    totalProducts: {
      type: Number,
      default: 0
    },
    totalFeeds: {
      type: Number,
      default: 0
    },
    totalStreamTime: {
      type: Number,
      default: 0
    }
  }))
  stats: {
    likes: number;
    subscribers: number;
    followers: number;
    views: number;
    totalVideos: number;
    totalPhotos: number;
    totalGalleries: number;
    totalProducts: number;
    totalFeeds: number;
    totalStreamTime: number;
  };

  @Prop({
    default: 0
  })
  score: number;

  @Prop({
    default: false
  })
  isOnline: boolean;

  @Prop()
  onlineAt: Date;

  @Prop()
  offlineAt: Date;

  @Prop()
  lastStreamingTime: Date;

  @Prop({
    default: false
  })
  live: boolean;

  @Prop({
    enum: [PUBLIC_CHAT, PRIVATE_CHAT, GROUP_CHAT, OFFLINE],
    default: OFFLINE
  })
  streamingStatus: string;

  @Prop({
    default: false
  })
  twitterConnected: boolean;

  @Prop({
    default: false
  })
  googleConnected: boolean;

  @Prop({
    default: 0
  })
  balance: number;

  @Prop({
    default: 0
  })
  commissionPercentage: number;

  @Prop({
    default: false,
    index: true
  })
  isFeatured: boolean;

  @Prop({
    default: false,
    index: true
  })
  isFeaturedPerformer: boolean;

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

export type PerformerDocument = HydratedDocument<Performer>;
export const PerformerSchema = SchemaFactory.createForClass(Performer);

PerformerSchema.index({
  status: 1,
  verifiedDocument: 1,
  name: 1,
  username: 1,
  dateOfBirth: 1
});

PerformerSchema.pre<any>('updateOne', async function preUpdateOne(next) {
  const model = await this.model.findOne(this.getQuery());
  if (!model) return next();
  const { stats } = model;
  if (!stats) {
    return next();
  }
  const score = (stats.subscribers || 0) * 3 + (stats.likes || 0) * 2 + (stats.views || 0);
  model.score = score || 0;
  await model.save();
  return next();
});
