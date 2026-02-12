import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class VaultDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  fromSourceId: ObjectId;

  @Expose()
  fromSource: string;

  @Expose()
  fileId: ObjectId;

  @Expose()
  type: string;

  @Expose()
  fileUrl?: string;

  @Expose()
  thumbnails?: string[];

  @Expose()
  name?: string;

  @Expose()
  size?: number;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(
      VaultDto,
      typeof model.toObject === 'function' ? model.toObject() : model
    );
  }
}
