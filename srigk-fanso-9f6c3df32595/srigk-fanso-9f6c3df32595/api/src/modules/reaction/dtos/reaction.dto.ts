import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { UserDto } from 'src/modules/user/dtos';
import { PerformerDto } from 'src/modules/performer/dtos';

export class ReactionDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  source: string;

  @Expose()
  action: string;

  @Expose()
  @Transform(({ obj }) => obj.objectId)
  objectId: ObjectId;

  @Expose()
  objectInfo: Record<string, any>;

  @Expose()
  objectType: string;

  @Expose()
  @Transform(({ obj }) => obj.createdBy)
  createdBy: ObjectId;

  @Expose()
  creator: Partial<UserDto | PerformerDto>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(ReactionDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setObjectInfo(object) {
    if (!object) this.objectInfo = null;
    else {
      this.objectInfo = typeof object.toSearchResponse === 'function' ? object.toSearchResponse() : object;
    }
  }

  setCreator(creator: UserDto | PerformerDto) {
    if (!creator) this.creator = null;
    else {
      this.creator = creator.toPublicResponse();
    }
  }
}
