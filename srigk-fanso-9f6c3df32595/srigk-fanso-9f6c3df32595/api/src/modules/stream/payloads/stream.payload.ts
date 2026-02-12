import {
  IsString,
  IsOptional,
  IsNumber,
  IsNotEmpty,
  IsBoolean,
  IsPositive,
  ValidateIf
} from 'class-validator';

export class StartStreamPayload {
  @IsOptional()
  @IsNumber()
  @IsPositive()
  @ValidateIf((o) => !o.isFree)
  price: number;

  @IsBoolean()
  @IsNotEmpty()
  isFree: boolean;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;
}

export class UpdateStreamPayload {
  @IsOptional()
  @IsNumber()
  @IsPositive()
  @ValidateIf((o) => !o.isFree)
  price: number;

  @IsBoolean()
  @IsOptional()
  isFree: boolean;

  @IsString()
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  description: string;
}
