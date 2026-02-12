import { IsString, IsOptional } from 'class-validator';

export class CategoryCreatePayload {
  @IsString()
  title: string;

  @IsString()
  type = 'post';

  @IsString()
  @IsOptional()
  slug: string;

  @IsString()
  @IsOptional()
  description: string;

  @IsString()
  @IsOptional()
  parentId: string;
}
