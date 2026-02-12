import { Storage } from 'src/modules/file/constants';
import {
  Prop, Schema, SchemaFactory
} from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({
  collection: 'files'
})
export class File {
  @Prop()
  type: string;

  @Prop()
  name: string;

  @Prop()
  description: string;

  @Prop()
  mimeType: string;

  @Prop({
    default: Storage.DiskStorage
  })
  server: string;

  @Prop()
  path: string;

  @Prop()
  absolutePath: string;

  @Prop()
  width: number;

  @Prop()
  height: number;

  @Prop()
  duration: number;

  @Prop()
  size: number;

  @Prop()
  status: string;

  @Prop()
  encoding: string;

  // store array of the files
  @Prop({
    type: MongooseSchema.Types.Mixed,
    _id: false
  })
  thumbnails: Array<Record<string, any>>;
  // eg avatar is attached to what user model?

  @Prop({
    type: [{
      itemId: MongooseSchema.Types.Mixed,
      itemType: String
    }],
    _id: false,
    index: true
  })
  refItems: Array<any>;

  @Prop()
  acl: string;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  metadata: Record<string, any>;

  @Prop({
    type: MongooseSchema.Types.Mixed
  })
  error: any;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  createdBy: ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId
  })
  updatedBy: ObjectId;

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

  @Prop({
    type: Boolean,
    default: false,
    index: true
  })
  isVault: boolean;

  @Prop({
    type: String
  })
  hash: string;
}

export type FileDocument = HydratedDocument<File>;

export const FileSchema = SchemaFactory.createForClass(File);
