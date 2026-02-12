import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsIn,
  ValidateIf,
  IsNumber,
  IsMongoId,
  IsBoolean
} from 'class-validator';
import {
  IsValidDateString,
  transformToBoolean,
  transformToDate,
  transformToNumber
} from 'src/modules/utils/decorators';

export class VideoCreatePayload {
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
  @IsBoolean()
  @Transform(transformToBoolean)
  isSale: string;

  @IsOptional()
  @IsBoolean()
  @Transform(transformToBoolean)
  isSchedule: string;

  @IsOptional()
  @IsValidDateString()
  @ValidateIf((o) => !!o.scheduledAt)
  @Transform(transformToDate)
  scheduledAt: Date;

  @IsOptional()
  @IsString({ each: true })
  @ValidateIf((o) => !!o.tags)
  tags: string[];

  @IsOptional()
  @IsNumber()
  @Transform(transformToNumber)
  price: number;

  @IsOptional()
  @IsString()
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
