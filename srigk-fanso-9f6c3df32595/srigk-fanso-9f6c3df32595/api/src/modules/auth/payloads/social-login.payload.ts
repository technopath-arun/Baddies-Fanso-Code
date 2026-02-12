import { IsString, IsNotEmpty } from 'class-validator';

export class AuthGooglePayload {
  @IsString()
  @IsNotEmpty()
  tokenId: string;

  @IsString()
  @IsNotEmpty()
  role: string;
}
export class AuthTwitterPayload {
  @IsString()
  @IsNotEmpty()
  callbackUrl: string;
}
