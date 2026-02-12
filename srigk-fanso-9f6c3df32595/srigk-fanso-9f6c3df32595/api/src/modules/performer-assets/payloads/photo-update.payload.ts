import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsIn,
  IsNumber,
  IsMongoId,
  ValidateIf
} from 'class-validator';
import { transformToNumber } from 'src/modules/utils/decorators';

export class PhotoUpdatePayload {
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  description: string;

  @IsString()
  @IsOptional()
  @IsIn(['draft', 'active', 'inactive'])
  status: string;

  @IsNumber()
  @IsOptional()
  @Transform(transformToNumber)
  price: number;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.galleryId)
  galleryId: string;
}
