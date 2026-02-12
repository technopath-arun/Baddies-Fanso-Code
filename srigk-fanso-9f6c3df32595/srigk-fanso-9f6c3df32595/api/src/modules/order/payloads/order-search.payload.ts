import { Transform } from 'class-transformer';
import {
  IsString, IsOptional, IsMongoId, ValidateIf
} from 'class-validator';
import { SearchRequest } from 'src/kernel/common';
import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';

export class OrderSearchPayload extends SearchRequest {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.userId)
  userId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsString()
  @IsOptional()
  deliveryStatus: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.deliveryAddressId)
  deliveryAddressId: string;

  @IsString()
  @IsOptional()
  phoneNumber: string;

  @IsOptional()
  @IsValidDateString()
  @ValidateIf((o) => !!o.fromDate)
  @Transform(transformToDate)
  fromDate: Date;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.toDate)
  toDate: Date;
}

export class OrderUpdatePayload extends SearchRequest {
  @IsString()
  @IsOptional()
  deliveryStatus: string;

  @IsOptional()
  @IsString()
  shippingCode: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.deliveryAddressId)
  deliveryAddressId: string;
}
