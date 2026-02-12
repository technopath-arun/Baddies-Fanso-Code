import { IsString, IsOptional, IsDateString } from 'class-validator';
import { SearchRequest } from 'src/kernel/common';

export class PaymentTokenSearchPayload extends SearchRequest {
  @IsString()
  @IsOptional()
  source: string;

  @IsString()
  @IsOptional()
  sourceId: string;

  @IsString()
  @IsOptional()
  targetId: string;

  @IsString()
  @IsOptional()
  performerId: string;

  @IsString()
  @IsOptional()
  status: string;

  @IsString()
  @IsOptional()
  type: string;

  @IsString()
  @IsOptional()
  target: string;

  @IsString()
  @IsOptional()
  fromDate: string;

  @IsString()
  @IsOptional()
  toDate: string;

  @IsOptional()
  @IsString()
  shippingStatus: string;

  @IsOptional()
  @IsString()
  orderStatus: string;
}
