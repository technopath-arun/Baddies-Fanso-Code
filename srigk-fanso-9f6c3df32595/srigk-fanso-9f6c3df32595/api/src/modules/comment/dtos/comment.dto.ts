import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserDto } from 'src/modules/user/dtos';

export class CommentDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  objectType: string;

  @Expose()
  @Transform(({ obj }) => obj.objectId)
  objectId: ObjectId;

  @Expose()
  content: string;

  @Expose()
  @Transform(({ obj }) => obj.createdBy)
  createdBy: ObjectId;

  @Expose()
  creator: Partial<UserDto>;

  @Expose()
  object: Record<string, any>;

  @Expose()
  isAuth: boolean;

  @Expose()
  @Transform(({ obj }) => obj.recipientId)
  recipientId: ObjectId;

  @Expose()
  isLiked: boolean;

  @Expose()
  totalReply: number;

  @Expose()
  totalLike: number;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(CommentDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setObject(obj: any) {
    if (!obj) this.object = null;
    else if (typeof obj.toPublicResponse === 'function') this.object = obj.toPublicResponse();
    else if (typeof obj.toResponse === 'function') this.object = obj.toResponse();
    else this.object = obj;
  }

  setCreator(creator: UserDto | PerformerDto) {
    if (!creator) {
      this.creator = null;
      return;
    }

    this.creator = creator.toPublicResponse();
  }

  setIsLiked(isLiked: boolean) {
    this.isLiked = isLiked;
  }

  setIsAuth(user: UserDto | PerformerDto) {
    this.isAuth = `${user._id}` === `${this.recipientId}` || `${user._id}` === `${this.createdBy}`;
  }
}
