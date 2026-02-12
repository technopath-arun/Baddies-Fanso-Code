import {
  IsString,
  IsOptional,
  IsNotEmpty,
  IsIn,
  IsMongoId,
  ValidateIf
} from 'class-validator';

import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';
import { Transform } from 'class-transformer';
import { POLL_TARGET_SOURCE } from '../constants';

export class PollCreatePayload {
  @IsString()
  @IsNotEmpty()
  description: string;

  @IsOptional()
  @IsValidDateString()
  @Transform(transformToDate)
  @ValidateIf((o) => !!o.expiredAt)
  expiredAt: Date;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;
}

export class VoteCreatePayload {
  @IsString()
  @IsOptional()
  @IsIn([POLL_TARGET_SOURCE.FEED])
  targetSource = 'feed';

  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  targetId: string;
}
