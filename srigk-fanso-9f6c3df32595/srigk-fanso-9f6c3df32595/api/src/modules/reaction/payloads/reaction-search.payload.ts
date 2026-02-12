import { SearchRequest } from 'src/kernel/common';
import { ObjectId } from 'mongodb';
import {
  IsMongoId, IsOptional, IsString, ValidateIf
} from 'class-validator';

export class ReactionSearchRequestPayload extends SearchRequest {
  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.objectId)
  objectId: string | ObjectId;

  @IsOptional()
  @IsString()
  action: string;

  @IsOptional()
  @IsString()
  objectType: string;

  @IsOptional()
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.createdBy)
  createdBy: string | ObjectId;
}
