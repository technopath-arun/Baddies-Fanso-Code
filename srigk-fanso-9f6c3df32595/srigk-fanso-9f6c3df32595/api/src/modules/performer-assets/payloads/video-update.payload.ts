import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsIn,
  IsNumber,
  IsMongoId,
  ValidateIf,
  IsBoolean
} from 'class-validator';
import {
  IsValidDateString,
  transformToBoolean,
  transformToDate,
  transformToNumber
} from 'src/modules/utils/decorators';

export class VideoUpdatePayload {
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  description: string;

  @IsString()
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status: string;

  @IsOptional()
  @IsString({ each: true })
  tags: string[];

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  isSchedule: string;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.scheduledAt)
  scheduledAt: Date;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  isSale: string;

  @IsOptional()
  @IsNumber()
  @Transform(transformToNumber)
  price: number;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsOptional()
  @IsMongoId({ each: true })
  @ValidateIf((o) => !!o.participantIds)
  participantIds: string[];

  @IsString()
  @IsOptional()
  fileId: string;

  @IsString()
  @IsOptional()
  thumbnailId: string;

  @IsString()
  @IsOptional()
  teaserId: string;
}
