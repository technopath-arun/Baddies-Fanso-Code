import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'performerblockcountries'
})
export class PerformerBlockCountry {
  @Prop()
  source: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    index: true,
    unique: true
  })
  sourceId: ObjectId;

  @Prop({
    type: [{
      type: String
    }]
  })
  countryCodes: string[];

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

export type PerformerBlockCountryDocument = HydratedDocument<PerformerBlockCountry>;

export const PerformerBlockCountrySchema = SchemaFactory.createForClass(PerformerBlockCountry);

PerformerBlockCountrySchema.index({ sourceId: 1, countryCodes: 1 });
