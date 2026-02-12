import {
  IsString, MinLength, IsNotEmpty, IsOptional,
  IsMongoId,
  ValidateIf
} from 'class-validator';

export class PasswordChangePayload {
  @IsString()
  @IsOptional()
  source = 'user';

  @IsString()
  @MinLength(6)
  @IsNotEmpty()
  password: string;
}

export class PasswordUserChangePayload {
  @IsOptional()
  @IsString()
  source: string;

  @IsString()
  @IsMongoId()
  @ValidateIf((o) => !!o.userId)
  userId: string;

  @IsString()
  @MinLength(6)
  @IsNotEmpty()
  password: string;
}
