import {
  IsString,
  IsOptional,
  IsIn,
  IsMongoId,
  ValidateIf
} from 'class-validator';

export class PhotoCreatePayload {
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  description: string;

  @IsString()
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status: string;

  // @IsNumber()
  @IsOptional()
  price: number;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.galleryId)
  galleryId: string;

  @IsString({ each: true })
  @IsOptional()
  fileIds: string[];
}
