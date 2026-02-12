import {
  IsString,
  IsOptional,
  IsIn,
  IsNumber,
  IsMongoId,
  ValidateIf
} from 'class-validator';

import { Transform } from 'class-transformer';
import { transformToNumber } from 'src/modules/utils/decorators';
import { PRODUCT_STATUS, PRODUCT_TYPE } from '../constants';

export class ProductUpdatePayload {
  @IsOptional()
  name: string;

  @IsString()
  @IsOptional()
  description: string;

  @IsString()
  @IsOptional()
  @IsIn([PRODUCT_STATUS.ACTIVE, PRODUCT_STATUS.INACTIVE])
  status: string;

  @IsString()
  @IsOptional()
  @IsIn([PRODUCT_TYPE.DIGITAL, PRODUCT_TYPE.PHYSICAL])
  type: string;

  @IsOptional()
  @IsNumber()
  @Transform(transformToNumber)
  price: number;

  @IsOptional()
  @IsNumber()
  @Transform(transformToNumber)
  stock: number;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsString()
  @IsOptional()
  imageId: string;

  @IsString()
  @IsOptional()
  digitalFileId: string;
}
