import { IsString, IsNotEmpty } from 'class-validator';

export class ConversationUpdatePayload {
  @IsNotEmpty()
  @IsString()
  name: string;
}
