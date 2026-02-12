import { Transform } from 'class-transformer';
import {
  IsString, IsOptional, IsMongoId, ValidateIf
} from 'class-validator';
import { SearchRequest } from 'src/kernel/common';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';

export class GallerySearchRequest extends SearchRequest {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.excludedId)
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
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.fromDate)
  fromDate: Date;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.toDate)
  toDate: Date;
}
