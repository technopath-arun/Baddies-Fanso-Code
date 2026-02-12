import { Transform } from 'class-transformer';
import {
  IsString, IsOptional, IsBoolean, IsMongoId,
  ValidateIf
} from 'class-validator';
import { SearchRequest } from 'src/kernel/common';
import { IsValidDateString, transformToBoolean, transformToDate } from 'src/modules/utils/decorators';

export class VideoSearchRequest extends SearchRequest {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.excludedId)
  excludedId: string;

  @IsString()
  @IsOptional()
  status: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  isSale: string;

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
