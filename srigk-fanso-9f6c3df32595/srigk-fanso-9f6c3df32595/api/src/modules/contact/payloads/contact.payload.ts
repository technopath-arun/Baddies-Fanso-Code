import {
  IsString, IsNotEmpty,
  IsEmail,
  MinLength
} from 'class-validator';

export class ContactPayload {
  @IsString()
  @IsNotEmpty()
  name: any;

  @IsString()
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  message: string;
}
