import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({
  collection: 'emailtemplates'
})
export class EmailTemplate {
  @Prop()
  name: string;

  @Prop()
  description: string;

  @Prop({
    index: true,
    unique: true
  })
  key: string;

  @Prop({
    default: ''
  })
  subject: string;

  @Prop({
    default: ''
  })
  content: string;

  @Prop({
    default: ''
  })
  layout: string;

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

export type EmailTemplateDocument = HydratedDocument<EmailTemplate>;

export const EmailTemplateSchema = SchemaFactory.createForClass(EmailTemplate);
