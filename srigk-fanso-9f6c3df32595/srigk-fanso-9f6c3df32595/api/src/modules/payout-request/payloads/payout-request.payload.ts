import {
  IsString,
  IsOptional,
  IsNotEmpty,
  IsIn,
  IsNumber,
  Min,
  IsPositive,
  IsMongoId,
  ValidateIf
} from 'class-validator';

import { SearchRequest } from 'src/kernel/common';
import { ObjectId } from 'mongodb';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';
import { Transform } from 'class-transformer';
import { STATUSES, SOURCE_TYPE } from '../constants';

export class PayoutRequestCreatePayload {
  @IsNotEmpty()
  @IsString()
  @IsIn([SOURCE_TYPE.PERFORMER, SOURCE_TYPE.AGENT])
  source: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  requestTokens: number;

  @IsString()
  @IsOptional()
  requestNote: string;

  @IsOptional()
  @IsString()
  paymentAccountType?: string;
}

export class PayoutRequestPerformerUpdatePayload {
  @IsString()
  @IsOptional()
  requestNote: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  @IsPositive()
  requestTokens: number;

  @IsOptional()
  @IsString()
  paymentAccountType?: string;
}

export class PayoutRequestUpdatePayload {
  @IsNotEmpty()
  @IsString()
  @IsIn([STATUSES.PENDING, STATUSES.REJECTED, STATUSES.DONE, STATUSES.APPROVED])
  status: string;

  @IsOptional()
  @IsString()
  adminNote: string;
}

export class PayoutRequestSearchPayload extends SearchRequest {
  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.sourceId)
  sourceId: string | ObjectId;

  @IsOptional()
  @IsString()
  paymentAccountType?: string;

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

  @IsOptional()
  @IsString()
  status: string;

  @IsOptional()
  @IsString()
  source: string;
}
