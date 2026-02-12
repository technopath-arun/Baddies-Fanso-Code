import { IsString, IsOptional } from 'class-validator';

export class CategoryUpdatePayload {
  @IsString()
  title: string;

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
