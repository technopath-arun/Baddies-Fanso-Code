import { PerformerDto } from 'src/modules/performer/dtos';
import { UserDto } from 'src/modules/user/dtos';
import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class FollowDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.followerId)
  followerId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.followingId)
  followingId: ObjectId;

  @Expose()
  followerInfo: Partial<UserDto | PerformerDto>;

  @Expose()
  followingInfo: Partial<UserDto | PerformerDto>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(FollowDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setFollower(user: UserDto | PerformerDto) {
    if (!user) this.followerInfo = null;
    else {
      this.followerInfo = user.toPublicResponse();
    }
  }

  setFollowing(user: UserDto | PerformerDto) {
    if (!user) this.followingInfo = null;
    else {
      this.followingInfo = user.toPublicResponse();
    }
  }
}
