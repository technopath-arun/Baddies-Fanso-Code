import {
  IsNotEmpty,
  IsNumber,
  IsOptional, IsPositive, IsString
} from 'class-validator';

export class PurchaseTokenPayload {
  @IsNumber()
  @IsNotEmpty()
  @IsPositive()
  amount: number;

  @IsString()
  @IsOptional()
  cardId: string;

  @IsString()
  @IsOptional()
  couponCode: string;

  @IsString()
  @IsOptional()
  paymentGateway: string;
}
