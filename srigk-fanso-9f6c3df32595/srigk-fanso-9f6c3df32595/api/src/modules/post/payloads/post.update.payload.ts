import {
  IsString, IsOptional, IsArray, IsIn, IsNumber, ValidateNested
} from 'class-validator';

import { PostMetaPayload } from './post-meta.payload';

export class PostUpdatePayload {
  @IsString()
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  authorId: string;

  @IsString()
  type = 'post';

  @IsString()
  @IsOptional()
  slug: string;

  @IsNumber()
  @IsOptional()
  ordering: number;

  @IsString()
  @IsOptional()
  content: string;

  @IsString()
  @IsOptional()
  shortDescription: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  categoryIds: string[] = [];

  @IsString()
  @IsOptional()
  @IsIn(['draft', 'published'])
  status;

  @IsString()
  @IsOptional()
  image: string;

  @IsOptional()
  @ValidateNested()
  meta?: PostMetaPayload[];
}
