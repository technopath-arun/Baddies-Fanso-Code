import { IsMongoId, IsOptional, IsString } from 'class-validator';
import { SearchRequest } from 'src/kernel/common';

export class FollowSearchRequestPayload extends SearchRequest {
  @IsMongoId()
  @IsString()
  @IsOptional()
  followerId: string;

  @IsMongoId()
  @IsString()
  @IsOptional()
  followingId: string;
}
