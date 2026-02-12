import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'settings'
})
export class Setting {
  @Prop({
    required: true,
    index: true
  })
  key: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  value: any;

  @Prop()
  name: string;

  @Prop()
  description: string;

  @Prop({
    default: 'system',
    required: true,
    index: true
  })
  group: string;

  @Prop({
    default: false
  })
  public: boolean;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  extra: any;

  @Prop({
    default: 'text'
  })
  type: string;

  @Prop({
    default: false
  })
  visible: boolean;

  @Prop({
    default: true
  })
  editable: boolean;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  meta: any;

  @Prop()
  ordering: number;

  @Prop({
    default: false
  })
  autoload: boolean;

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

export type SettingDocument = HydratedDocument<Setting>;

export const SettingSchema = SchemaFactory.createForClass(Setting);
