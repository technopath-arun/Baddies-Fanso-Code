import {
  IsString,
  IsOptional,
  IsEmail,
  Validate,
  IsIn,
  IsNotEmpty,
  IsBoolean,
  IsNumber,
  IsISO31661Alpha2
} from 'class-validator';

import { Username } from '../validators/username.validator';
import { GENDERS } from '../constants';

export class UserRegisterPayload {
  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  @IsOptional()
  firstName: string;

  @IsString()
  @IsOptional()
  lastName: string;

  @IsString()
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  @IsString()
  @Validate(Username)
  @IsOptional()
  username: string;

  @IsString()
  @IsOptional()
  @IsIn(GENDERS)
  gender: string;

  @IsString()
  @IsOptional()
  @IsISO31661Alpha2()
  country: string;

  @IsString()
  @IsOptional()
  phone: string;
}

export class UserCreatePayload extends UserRegisterPayload {
  @IsString({ each: true })
  @IsOptional()
  roles: string[];

  @IsBoolean()
  @IsOptional()
  verifiedEmail: boolean;

  @IsNumber()
  @IsOptional()
  balance: number;
}
