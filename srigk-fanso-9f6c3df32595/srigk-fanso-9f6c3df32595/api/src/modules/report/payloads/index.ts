import { SearchRequest } from 'src/kernel/common';
import {
  IsString, IsOptional, IsNotEmpty, IsIn,
  IsMongoId,
  ValidateIf
} from 'class-validator';

import { REPORT_TARGET } from '../constants';

export class ReportSearchRequestPayload extends SearchRequest {
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.targetId)
  targetId: string;

  @IsOptional()
  @IsString()
  target: string;

  @IsOptional()
  @IsString()
  source: string;

  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.sourceId)
  sourceId: string;

  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;
}

export class ReportCreatePayload {
  @IsString()
  @IsOptional()
  @IsIn([
    REPORT_TARGET.FEED,
    REPORT_TARGET.COMMENT,
    REPORT_TARGET.GALLERY,
    REPORT_TARGET.VIDEO,
    REPORT_TARGET.GALLERY,
    REPORT_TARGET.PRODUCT
  ])
  target = REPORT_TARGET.FEED;

  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  targetId: string;

  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  performerId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description: string;
}
