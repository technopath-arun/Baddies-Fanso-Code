import { ObjectId } from 'mongodb';
import { FileDto } from 'src/modules/file';
import { Expose, Transform, plainToInstance } from 'class-transformer';

export class UserDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  name: string;

  @Expose()
  firstName: string;

  @Expose()
  lastName: string;

  @Expose()
  email: string;

  @Expose()
  phone: string;

  @Expose()
  @Transform(({ obj }) => obj.roles)
  roles: string[] = ['user'];

  @Expose()
  @Transform(({ obj }) => obj.avatarId)
  avatarId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.stats)
  stats: {
    totalSubscriptions: number;
    following: number;
  };

  @Expose()
  avatarPath: string;

  @Expose()
  status: string;

  @Expose()
  username: string;

  @Expose()
  gender: string;

  @Expose()
  balance: number;

  @Expose()
  country: string; // iso code

  @Expose()
  verifiedEmail: boolean;

  @Expose()
  isOnline: boolean;

  isPerformer: boolean = false;

  @Expose()
  twitterConnected: boolean;

  @Expose()
  googleConnected: boolean;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(UserDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  getName() {
    if (this.name) return this.name;
    return [this.firstName || '', this.lastName || ''].filter((i) => !!i).join(' ');
  }

  toPublicResponse() {
    return {
      _id: this._id,
      name: this.name || this.getName(), // TODO - check me
      avatar: FileDto.getPublicUrl(this.avatarPath),
      username: this.username,
      isOnline: this.isOnline,
      stats: this.stats,
      isPerformer: false,
      country: this.country,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }

  toResponse(includePrivateInfo = false, isAdmin: boolean = false): Partial<UserDto> {
    const publicInfo = {
      _id: this._id,
      name: this.getName(),
      avatar: FileDto.getPublicUrl(this.avatarPath),
      username: this.username,
      isOnline: this.isOnline,
      stats: this.stats,
      isPerformer: false,
      country: this.country,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };

    const privateInfo = {
      twitterConnected: this.twitterConnected,
      googleConnected: this.googleConnected,
      email: this.email,
      firstName: this.firstName,
      lastName: this.lastName,
      phone: this.phone,
      status: this.status,
      gender: this.gender,
      balance: this.balance,
      roles: this.roles,
      verifiedEmail: this.verifiedEmail
    };

    if (isAdmin) {
      return {
        ...publicInfo,
        ...privateInfo
      };
    }

    if (!includePrivateInfo) {
      return publicInfo;
    }

    return {
      ...publicInfo,
      ...privateInfo
    };
  }
}
