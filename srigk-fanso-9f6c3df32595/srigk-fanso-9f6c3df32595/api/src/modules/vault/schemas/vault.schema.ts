import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'vaults',
  timestamps: true
})
export class Vault {
  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  fromSourceId: MongooseSchema.Types.ObjectId;

  @Prop({
    type: String,
    default: 'performer'
  })
  fromSource: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  fileId: MongooseSchema.Types.ObjectId;

  @Prop({
    type: String,
    default: 'performer'
  })
  type: string;

  @Prop({
    type: String
  })
  hash: string;
}

export type VaultDocument = HydratedDocument<Vault>;
export const VaultSchema = SchemaFactory.createForClass(Vault);

VaultSchema.index({
  fromSourceId: 1,
  fileId: 1
});
