import {
  IsString, IsOptional, IsNotEmpty,
  IsMongoId,
  MinLength
} from 'class-validator';

export class CommentCreatePayload {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  content: string;

  @IsString()
  @IsOptional()
  objectType: string;

  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  objectId: string;
}

export class CommentEditPayload {
  @IsString()
  @IsNotEmpty()
  content: string;
}
