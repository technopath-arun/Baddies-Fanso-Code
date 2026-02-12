import { Transform } from 'class-transformer';
import {
  IsString, IsOptional, IsBoolean, IsNumber, IsNotEmpty,
  IsMongoId,
  ValidateIf
} from 'class-validator';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';

export class FeedCreatePayload {
  @IsString()
  @IsNotEmpty()
  type: string;

  @IsString()
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  fromSourceId: string;

  @IsString()
  @IsNotEmpty()
  text: string;

  @IsOptional()
  @IsString({ each: true })
  @IsMongoId({ each: true })
  @ValidateIf((o) => !!o.fileIds)
  fileIds: string[];

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.thumbnailId)
  thumbnailId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.teaserId)
  teaserId: string;

  @IsString()
  @IsOptional()
  pollDescription: string;

  @IsOptional()
  @IsString({ each: true })
  @IsMongoId({ each: true })
  @ValidateIf((o) => !!o.pollIds)
  pollIds: string[];

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.pollExpiredAt)
  pollExpiredAt: Date;

  @IsBoolean()
  @IsOptional()
  isSale: boolean;

  @IsNumber()
  @IsOptional()
  @ValidateIf((o) => !!o.isSale)
  price: number;

  @IsString()
  @IsOptional()
  status: string;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.streamingScheduled)
  streamingScheduled: Date;
}
