import { IsString, IsOptional } from 'class-validator';

export class PostMetaPayload {
  @IsString()
  key: string;

  @IsOptional()
  value: any;
}
