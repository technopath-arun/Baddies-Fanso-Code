import {
  IsString, IsMongoId, IsOptional, ValidateIf
} from 'class-validator';
import { SearchRequest } from 'src/kernel/common';

export class MessageListRequest extends SearchRequest {
  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.conversationId)
  conversationId: string;
}
