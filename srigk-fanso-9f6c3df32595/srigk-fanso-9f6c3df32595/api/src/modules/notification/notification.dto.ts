import { Expose, Transform } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { UserDto } from '../user/dtos';

export class NotificationDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.userId)
  userId: ObjectId;

  @Expose()
  type: string;

  @Expose()
  title: string;

  @Expose()
  message: string;

  @Expose()
  refSource: string;

  @Expose()
  @Transform(({ obj }) => obj.refId)
  refId: ObjectId;

  @Expose()
  reference: any;

  @Expose()
  readAt: Date;

  @Expose()
  createdBy: ObjectId;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  @Expose()
  refItem?: any;

  @Expose()
  user: UserDto;
}
