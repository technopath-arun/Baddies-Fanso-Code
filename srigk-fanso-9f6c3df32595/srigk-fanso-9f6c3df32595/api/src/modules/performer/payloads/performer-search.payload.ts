import {
  IsString, IsOptional,
  IsBoolean,
  IsMongoId,
  ValidateIf,
  IsISO31661Alpha2
} from 'class-validator';
import { SearchRequest } from 'src/kernel/common';

import { Transform } from 'class-transformer';
import {
  IsValidDateString, transformToArrayFromString, transformToBoolean,
  transformToDate
} from 'src/modules/utils/decorators';

export class PerformerSearchPayload extends SearchRequest {
  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  @ValidateIf((o) => !!o.isFreeSubscription)
  isFreeSubscription: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  @ValidateIf((o) => !!o.isFeatured)
  isFeatured: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  @ValidateIf((o) => !!o.isFeaturedPerformer)
  isFeaturedPerformer: string;

  @IsOptional()
  @IsString()
  age: string;

  @IsOptional()
  @IsString({ each: true })
  @IsMongoId({ each: true })
  @ValidateIf((o) => !!o.performerIds)
  performerIds: string;

  @IsString()
  @IsOptional()
  gender: string;

  @IsString()
  @IsOptional()
  status: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  @ValidateIf((o) => !!o.verifiedEmail)
  verifiedEmail: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  @ValidateIf((o) => !!o.verifiedDocument)
  verifiedDocument: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  verifiedAccount: string;

  @ValidateIf((o) => !!o.country)
  @IsString()
  @IsISO31661Alpha2()
  @IsOptional()
  country: string;

  @IsString()
  @IsOptional()
  height: string;

  @IsString()
  @IsOptional()
  weight: string;

  @IsString()
  @IsOptional()
  hair: string;

  @IsString()
  @IsOptional()
  pubicHair: string;

  @IsString()
  @IsOptional()
  butt: string;

  @IsString()
  @IsOptional()
  ethnicity: string;

  @IsString()
  @IsOptional()
  bodyType: string;

  @IsString()
  @IsOptional()
  eyes: string;

  @IsString()
  @IsOptional()
  sexualOrientation: string;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.fromAge)
  fromAge: Date;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.toAge)
  toAge: Date;

  @IsString()
  @IsOptional()
  streamingStatus: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  followed: string;

  @IsOptional()
  @IsString({ each: true })
  @IsMongoId({ each: true })
  @Transform(transformToArrayFromString)
  @ValidateIf((o) => !!o.categoryIds)
  categoryIds: string[];
}
