import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({
  collection: 'siteblockcountries'
})
export class SiteBlockCountry {
  @Prop({
    index: true,
    unique: true
  })
  countryCode: string;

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

export type SiteBlockCountryDocument = HydratedDocument<SiteBlockCountry>;

export const SiteBlockCountrySchema = SchemaFactory.createForClass(SiteBlockCountry);
