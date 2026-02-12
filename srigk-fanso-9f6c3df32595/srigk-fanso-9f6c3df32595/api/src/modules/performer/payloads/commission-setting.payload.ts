import {
  IsString, IsNotEmpty, IsNumber, Min, Max,
  IsMongoId
} from 'class-validator';

export class CommissionSettingPayload {
  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  performerId: string;

  @IsNumber()
  @Min(0.01)
  @Max(0.99)
  @IsNotEmpty()
  commissionPercentage: number;
}
