import {
  IsString, IsNotEmpty, IsBoolean, IsOptional
} from 'class-validator';

export class LoginByUsernamePayload {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  @IsBoolean()
  @IsOptional()
  remember: boolean;
}
