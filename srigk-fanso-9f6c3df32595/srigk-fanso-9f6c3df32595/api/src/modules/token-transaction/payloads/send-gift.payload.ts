import {
  IsNotEmpty,
  IsOptional,
  IsString
} from 'class-validator';

export class SendGiftPayload {
  @IsString()
  @IsNotEmpty()
  performerId: string;

  @IsString()
  @IsOptional()
  conversationId: string;
}
