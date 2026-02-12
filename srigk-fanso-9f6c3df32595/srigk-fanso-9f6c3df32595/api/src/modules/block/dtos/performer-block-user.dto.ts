import { Expose, Transform, plainToInstance } from 'class-transformer';
import { UserDto } from 'src/modules/user/dtos';
import { PerformerDto } from 'src/modules/performer/dtos';
import { ObjectId } from 'mongodb';

export class PerformerBlockUserDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  source: string;

  @Expose()
  @Transform(({ obj }) => obj.sourceId)
  sourceId: ObjectId;

  @Expose()
  target: string;

  @Expose()
  @Transform(({ obj }) => obj.targetId)
  targetId: ObjectId;

  @Expose()
  reason: string;

  @Expose()
  targetInfo: Record<string, any>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(PerformerBlockUserDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  public setTargetInfo(target: UserDto | PerformerDto) {
    if (!target) {
      this.targetInfo = null;
      return;
    }

    this.targetInfo = target.toPublicResponse();
  }
}
