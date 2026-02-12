import { Transform } from 'class-transformer';
import {
  IsMongoId,
  IsOptional,
  IsString,
  ValidateIf
} from 'class-validator';

import { SearchRequest } from 'src/kernel';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';

export class SubscriptionSearchRequestPayload extends SearchRequest {
  @IsOptional()
  @IsString({ each: true })
  @IsMongoId({ each: true })
  @ValidateIf((o) => !!o.userIds)
  userIds: string[];

  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.userId)
  userId: string;

  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.transactionId)
  transactionId: string;

  @IsString()
  @IsOptional()
  subscriptionId: string;

  @IsString()
  @IsOptional()
  subscriptionType: string;

  @IsString()
  @IsOptional()
  paymentGateway: string;

  @IsString()
  @IsOptional()
  status: string;

  @IsOptional()
  @IsValidDateString()
  @ValidateIf((o) => !!o.fromDate)
  @Transform(transformToDate)
  fromDate: Date;

  @IsOptional()
  @IsValidDateString()
  @ValidateIf((o) => !!o.toDate)
  @Transform(transformToDate)
  toDate: Date;
}
