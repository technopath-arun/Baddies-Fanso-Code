import {
  Prop, Schema, SchemaFactory, raw
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

import { STATUS_ACTIVE, ROLE_USER } from '../constants';

@Schema({
  collection: 'users'
})
export class User {
  @Prop()
  name: string;

  @Prop()
  firstName: string;

  @Prop()
  lastName: string;

  @Prop({
    type: String,
    index: true,
    unique: true,
    trim: true,
    // uniq if not null
    sparse: true
  })
  username: string;

  @Prop({
    type: String,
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

  @Prop({
    type: [{
      type: String,
      default: ROLE_USER
    }]
  })
  roles: string[];

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  avatarId: ObjectId | MongooseSchema.Types.ObjectId;

  @Prop()
  avatarPath: string;

  @Prop({
    default: STATUS_ACTIVE,
    index: true
  })
  status: string;

  @Prop({
    index: true
  })
  gender: string;

  @Prop({
    default: 0
  })
  balance: number;

  @Prop()
  country: string;

  @Prop({
    default: false
  })
  isOnline: boolean;

  @Prop()
  onlineAt: Date;

  @Prop()
  offlineAt: Date;

  @Prop(raw({
    totalSubscriptions: {
      type: Number,
      default: 0
    },
    following: {
      type: Number,
      default: 0
    }
  }))
  stats: {
    totalSubscriptions: number;
    following: number;
  };

  @Prop({
    default: false
  })
  googleConnected: boolean;

  @Prop({
    default: false
  })
  twitterConnected: boolean;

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

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.index({
  name: 1,
  username: 1,
  email: 1,
  createdAt: 1
});

UserSchema.index({
  status: 1,
  roles: 1,
  name: 1,
  username: 1,
  createdAt: 1
});
