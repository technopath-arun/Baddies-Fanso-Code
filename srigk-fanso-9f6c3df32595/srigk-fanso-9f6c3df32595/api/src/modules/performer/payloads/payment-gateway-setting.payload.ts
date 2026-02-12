import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsMongoId,
  ValidateIf
} from 'class-validator';

export class PaymentGatewaySettingPayload {
  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.performerId)
  performerId: string;

  @IsString()
  @IsNotEmpty()
  key: string;

  @IsString()
  @IsOptional()
  status: string;

  @IsNotEmpty()
  value: any;
}
