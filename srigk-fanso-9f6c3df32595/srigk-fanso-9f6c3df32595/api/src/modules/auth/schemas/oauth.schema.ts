import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'oauthloginsocials'
})

export class OAuthLogin {
  @Prop({
    default: 'user'
  })
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true
  })
  sourceId: ObjectId;

  @Prop({
    type: String
  })
  provider: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  value: Record<string, any>;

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

export type OAuthLoginDocument = HydratedDocument<OAuthLogin>;
export const OAuthLoginSchema = SchemaFactory.createForClass(OAuthLogin);
