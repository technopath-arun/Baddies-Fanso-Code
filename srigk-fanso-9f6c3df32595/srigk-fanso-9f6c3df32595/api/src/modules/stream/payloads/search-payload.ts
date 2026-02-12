import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsMongoId,
  IsOptional,
  IsString,
  ValidateIf
} from 'class-validator';

import { SearchRequest } from 'src/kernel';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';

export class SearchStreamPayload extends SearchRequest {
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
  type: string;

  @IsOptional()
  @IsBoolean()
  isFree: boolean;

  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;
}
