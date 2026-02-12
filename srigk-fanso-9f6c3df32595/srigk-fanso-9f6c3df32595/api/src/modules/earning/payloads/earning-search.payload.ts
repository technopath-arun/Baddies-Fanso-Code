import { SearchRequest } from 'src/kernel/common';
import {
  IsString,
  IsOptional,
  IsNotEmpty,
  IsBoolean,
  IsMongoId,
  ValidateIf
} from 'class-validator';
import { ObjectId } from 'mongodb';
import { IsValidDateString, transformToBoolean, transformToDate } from 'src/modules/utils/decorators';
import { Transform } from 'class-transformer';

export class EarningSearchRequestPayload extends SearchRequest {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string | ObjectId;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.transactionId)
  transactionId: string | ObjectId;

  @IsString()
  @IsOptional()
  sourceType: string;

  @IsString()
  @IsOptional()
  type: string;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.fromDate)
  fromDate: Date;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.toDate)
  toDate: Date;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.paidAt)
  paidAt: Date;

  @IsBoolean()
  @IsOptional()
  @Transform(transformToBoolean)
  isPaid: string;

  @IsBoolean()
  @IsOptional()
  @Transform(transformToBoolean)
  isToken: string;
}

export class UpdateEarningStatusPayload {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsNotEmpty()
  @IsValidDateString()
  @Transform(transformToDate)
  fromDate: Date;

  @IsNotEmpty()
  @IsValidDateString()
  @Transform(transformToDate)
  toDate: Date;
}
