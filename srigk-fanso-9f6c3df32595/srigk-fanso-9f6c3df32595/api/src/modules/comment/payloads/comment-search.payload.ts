import { IsMongoId, IsString, ValidateIf } from 'class-validator';
import { SearchRequest } from 'src/kernel/common';

export class CommentSearchRequestPayload extends SearchRequest {
  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.objectId)
  objectId: string;

  @IsString()
  objectType: string;
}
