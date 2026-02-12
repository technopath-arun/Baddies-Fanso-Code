import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'auth_sessions'
})
export class AuthSession {
  @Prop()
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true,
    unique: true
  })
  sourceId: ObjectId;

  @Prop({
    index: true,
    unique: true
  })
  token: string;

  @Prop({
    type: Date,
    default: Date.now
  })
  expiryAt: Date;

  @Prop({
    type: Date,
    default: Date.now
  })
  createdAt: Date;
}

export type AuthSessionDocument = HydratedDocument<AuthSession>;

export const AuthSessionSchema = SchemaFactory.createForClass(AuthSession);
