import { IsString, IsOptional } from 'class-validator';
import { SearchRequest } from 'src/kernel';

export class AdminSearch extends SearchRequest {
  @IsString()
  @IsOptional()
  status: string;

  @IsString()
  @IsOptional()
  type = 'post';
}

export class UserSearch extends SearchRequest {
  @IsString()
  @IsOptional()
  type = 'post';
}
