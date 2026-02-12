import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsMongoId,
  IsOptional,
  IsString,
  ValidateIf
} from 'class-validator';
import { Types } from 'mongoose';
import { SearchRequest } from 'src/kernel/common';
import { IsValidDateString, transformToBoolean, transformToDate } from 'src/modules/utils/decorators';

export class FeedSearchRequest extends SearchRequest {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsString()
  @IsOptional()
  type: string;

  @IsBoolean()
  @IsOptional()
  @Transform(transformToBoolean)
  isHome: string;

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

  @IsString()
  @IsOptional()
  fromServerRequest: string;

  @IsOptional()
  @IsString()
  orientation: string;

  @IsOptional()
  @IsString()
  ids?: string[] | Types.ObjectId[];
}
