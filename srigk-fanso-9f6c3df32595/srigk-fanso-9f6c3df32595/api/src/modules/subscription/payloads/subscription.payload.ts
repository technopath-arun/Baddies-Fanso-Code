import {
  IsString, IsOptional, IsNotEmpty, IsIn,
  IsMongoId,
  ValidateIf
} from 'class-validator';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';
import { Transform } from 'class-transformer';
import { SUBSCRIPTION_TYPE } from '../constants';

export class SubscriptionCreatePayload {
  @IsString()
  @IsOptional()
  @IsIn([
    SUBSCRIPTION_TYPE.MONTHLY,
    SUBSCRIPTION_TYPE.YEARLY,
    SUBSCRIPTION_TYPE.FREE
  ])
  subscriptionType = SUBSCRIPTION_TYPE.MONTHLY;

  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  performerId: string;

  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  userId: string;

  @IsNotEmpty()
  @IsValidDateString()
  @ValidateIf((o) => !!o.expiredAt)
  @Transform(transformToDate)
  expiredAt: Date;

  @IsString()
  @IsOptional()
  status: string;
}

export class SubscriptionUpdatePayload {
  @IsString()
  @IsOptional()
  @IsIn([
    SUBSCRIPTION_TYPE.MONTHLY,
    SUBSCRIPTION_TYPE.YEARLY,
    SUBSCRIPTION_TYPE.FREE
  ])
  subscriptionType = SUBSCRIPTION_TYPE.MONTHLY;

  @IsNotEmpty()
  @IsValidDateString()
  @ValidateIf((o) => !!o.expiredAt)
  @Transform(transformToDate)
  expiredAt: Date;

  @IsString()
  @IsOptional()
  status: string;
}
