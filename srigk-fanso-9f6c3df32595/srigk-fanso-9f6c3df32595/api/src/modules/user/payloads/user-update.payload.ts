import {
  IsString, IsOptional, IsEmail, Validate, IsIn, IsBoolean, IsNumber,
  IsISO31661Alpha2
} from 'class-validator';

import { Username } from '../validators/username.validator';
import { GENDERS } from '../constants';

export class UserUpdatePayload {
  @IsString()
  @IsOptional()
  firstName: string;

  @IsString()
  @IsOptional()
  lastName: string;

  @IsString()
  @IsOptional()
  phone: string;

  @IsString()
  @IsOptional()
  name: string;

  @IsOptional()
  @IsEmail()
  email: string;

  @IsString()
  @Validate(Username)
  username: string;

  @IsString()
  @IsIn(GENDERS)
  @IsOptional()
  gender: string;

  @IsString()
  @IsOptional()
  @IsISO31661Alpha2()
  country: string;

  @IsString()
  @IsOptional()
  password: string;
}

export class AdminUpdatePayload extends UserUpdatePayload {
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
