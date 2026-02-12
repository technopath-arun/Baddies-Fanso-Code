import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class VoteDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.fromSourceId)
  fromSourceId: ObjectId;

  @Expose()
  fromSource: string;

  @Expose()
  @Transform(({ obj }) => obj.targetId)
  targetId: ObjectId;

  @Expose()
  targetSource: string;

  @Expose()
  @Transform(({ obj }) => obj.refId)
  refId: ObjectId;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(VoteDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }
}
