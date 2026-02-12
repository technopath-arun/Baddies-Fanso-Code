import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsIn,
  IsNumber
} from 'class-validator';

import { ObjectId } from 'mongodb';
import { PostMetaPayload } from './post-meta.payload';

export class PostCreatePayload {
  @IsString()
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  authorId: ObjectId;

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
  status = 'draft';

  @IsString()
  @IsOptional()
  image: string;

  @IsOptional()
  @ValidateNested()
  meta?: PostMetaPayload[];
}
