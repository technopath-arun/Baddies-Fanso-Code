import { Transform } from 'class-transformer';
import {
  IsString, IsOptional, IsMongoId, ValidateIf
} from 'class-validator';
import { ObjectId } from 'mongodb';
import { SearchRequest } from 'src/kernel/common';
import { IsValidDateString, transformToArrayFromString, transformToDate } from 'src/modules/utils/decorators';

export class PaymentSearchPayload extends SearchRequest {
  @IsString()
  @IsOptional()
  source: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.sourceId)
  sourceId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.targetId)
  targetId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsOptional()
  @IsMongoId({ each: true })
  @ValidateIf((o) => !!o.performerIds)
  @Transform(transformToArrayFromString)
  performerIds: string | ObjectId;

  @IsString()
  @IsOptional()
  status: string;

  @IsString()
  @IsOptional()
  type: string;

  @IsString()
  @IsOptional()
  target: string;

  @IsString()
  @IsOptional()
  paymentGateway: string;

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
