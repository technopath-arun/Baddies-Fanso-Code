import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'reports'
})
export class Report {
  @Prop()
  title: string;

  @Prop()
  description: string;

  @Prop({
    index: true
  })
  source: string;

  @Prop({
    index: true,
    type: MongooseSchema.Types.ObjectId
  })
  sourceId: ObjectId;

  @Prop({
    index: true,
    type: MongooseSchema.Types.ObjectId
  })
  performerId: ObjectId;

  @Prop({
    index: true
  })
  target: string;

  @Prop({
    index: true,
    type: MongooseSchema.Types.ObjectId
  })
  targetId: ObjectId;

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

export type ReportDocument = HydratedDocument<Report>;

export const ReportSchema = SchemaFactory.createForClass(Report);

ReportSchema.index({
  targetId: 1,
  sourceId: 1
});
