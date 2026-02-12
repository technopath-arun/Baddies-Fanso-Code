import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min
} from 'class-validator';

export class SendTipsPayload {
  @IsNumber()
  @Min(1)
  @IsNotEmpty()
  price: number;

  @IsString()
  @IsOptional()
  conversationId: string;

  @IsString()
  @IsOptional()
  streamType: string;

  @IsString()
  @IsOptional()
  sessionId: string;
}
