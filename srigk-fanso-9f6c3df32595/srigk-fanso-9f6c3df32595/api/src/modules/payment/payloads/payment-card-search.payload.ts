import { IsString, IsOptional } from 'class-validator';
import { SearchRequest } from 'src/kernel/common';

export class PaymentCardSearchPayload extends SearchRequest {
  @IsString()
  @IsOptional()
  paymentGateway: string;
}
