import {
  IsString, IsNotEmpty, IsObject
} from 'class-validator';

export class EmailVerificationPayload {
  @IsNotEmpty()
  @IsObject()
  source: {
    _id: string;
    email: string;
  };

  @IsNotEmpty()
  @IsString()
  sourceType: string;
}
