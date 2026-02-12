import {
  IsString,
  IsOptional,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsMongoId,
  ValidateIf
} from 'class-validator';

import { Transform } from 'class-transformer';
import { transformToNumber } from 'src/modules/utils/decorators';
import { PRODUCT_STATUS, PRODUCT_TYPE } from '../constants';

export class ProductCreatePayload {
  @IsNotEmpty()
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

  @IsNumber()
  @IsOptional()
  @Transform(transformToNumber)
  price: number;

  @IsOptional()
  @IsNumber()
  @Transform(transformToNumber)
  stock: number;

  @IsOptional()
  @IsString()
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
