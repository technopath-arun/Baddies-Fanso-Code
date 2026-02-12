import { Expose, Transform, plainToInstance } from 'class-transformer';
import { UserDto } from 'src/modules/user/dtos';
import { PerformerDto } from 'src/modules/performer/dtos';
import { ObjectId } from 'mongodb';

export class EarningDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.userId)
  userId: ObjectId;

  userInfo: Partial<UserDto>;

  @Expose()
  @Transform(({ obj }) => obj.transactionId)
  transactionId: ObjectId;

  @Expose()
  transactionInfo: Record<string, any>;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  performerInfo: Partial<PerformerDto>;

  @Expose()
  sourceType: string;

  @Expose()
  type: string;

  @Expose()
  grossPrice: number;

  @Expose()
  netPrice: number;

  @Expose()
  siteCommission: number;

  @Expose()
  isPaid: boolean;

  @Expose()
  paidAt: Date;

  @Expose()
  paymentGateway: string;

  @Expose()
  isToken: boolean;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(EarningDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformerInfo(performer: PerformerDto) {
    if (!performer) this.performerInfo = null;
    else {
      this.performerInfo = performer.toPublicResponse();
    }
  }

  setUserInfo(user: UserDto) {
    if (!user) this.userInfo = null;
    else {
      this.userInfo = user.toPublicResponse();
    }
  }

  setTransactionInfo(transaction: Record<string, any>) {
    this.transactionInfo = transaction;
  }
}

export interface IEarningStatResponse {
  totalGrossPrice: number;
  totalNetPrice: number;
  totalSiteCommission: number;
}
