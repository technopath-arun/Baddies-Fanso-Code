import { Transform } from 'class-transformer';
import {
  IsString, IsOptional, ValidateIf, IsMongoId
} from 'class-validator';
import { SearchRequest } from 'src/kernel/common';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';

export class ProductSearchRequest extends SearchRequest {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsString()
  @IsOptional()
  status: string;

  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.excludedId)
  excludedId: string;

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
