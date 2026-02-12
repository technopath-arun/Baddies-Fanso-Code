import {
  IsNotEmpty,
  IsString,
  IsIn,
  IsOptional,
  IsMongoId
} from 'class-validator';

export class SubscribePerformerPayload {
  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  performerId: string;

  @IsString()
  @IsOptional()
  cardId: string;

  @IsNotEmpty()
  @IsIn(['monthly', 'yearly', 'free'])
  type: string;

  @IsString()
  @IsOptional()
  paymentGateway: string;
}
