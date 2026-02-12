import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserDto } from 'src/modules/user/dtos';

export class SubscriptionDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  subscriptionType: string;

  @Expose()
  @Transform(({ obj }) => obj.userId)
  userId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  subscriptionId: string;

  @Expose()
  @Transform(({ obj }) => obj.transactionId)
  transactionId: ObjectId;

  @Expose()
  paymentGateway: string;

  @Expose()
  status: string;

  @Expose()
  meta: Record<string, any>;

  @Expose()
  startRecurringDate: Date;

  @Expose()
  nextRecurringDate: Date;

  @Expose()
  expiredAt: Date;

  @Expose()
  usedFreeSubscription: boolean;

  @Expose()
  userInfo: Partial<UserDto>;

  @Expose()
  performerInfo: Partial<PerformerDto>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(SubscriptionDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformerInfo(performer: PerformerDto) {
    if (!performer) this.performerInfo = null;
    else this.performerInfo = performer.toPublicResponse();
  }

  setUserInfo(user: UserDto) {
    if (!user) this.userInfo = null;
    else this.userInfo = user.toPublicResponse();
  }

  toResponse(includePrivateInfo = false) {
    const publicInfo = {
      _id: this._id,
      subscriptionType: this.subscriptionType,
      userId: this.userId,
      userInfo: this.userInfo,
      performerId: this.performerId,
      performerInfo: this.performerInfo,
      status: this.status,
      expiredAt: this.expiredAt,
      startRecurringDate: this.startRecurringDate,
      nextRecurringDate: this.nextRecurringDate,
      paymentGateway: this.paymentGateway
    };

    const privateInfo = {
      subscriptionId: this.subscriptionId,
      transactionId: this.transactionId,
      meta: this.meta
    };
    if (!includePrivateInfo) {
      return publicInfo;
    }

    return { ...publicInfo, ...privateInfo };
  }
}
