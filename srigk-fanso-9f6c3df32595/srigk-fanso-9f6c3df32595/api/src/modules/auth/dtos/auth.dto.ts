import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class AuthCreateDto {
  @Expose()
  source?: string = 'user';

  @Expose()
  @Transform(({ obj }) => obj.sourceId)
  sourceId: string | ObjectId;

  @Expose()
  type?: string = 'password';

  @Expose()
  key: string;

  @Expose()
  value?: string = '';
}

export class AuthUpdateDto extends AuthCreateDto { }

export class AuthDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id?: ObjectId | string;

  @Expose()
  source: string;

  @Expose()
  @Transform(({ obj }) => obj.sourceId)
  sourceId: string | ObjectId;

  @Expose()
  type: string;

  @Expose()
  key: string;

  @Expose()
  value: string;

  @Expose()
  salt: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(AuthDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }
}
