import { IsString, IsNotEmpty, IsMongoId } from 'class-validator';

export class UpdateOrderDeliveryAddressPayload {
  @IsString()
  @IsNotEmpty()
  @IsMongoId()
  deliveryAddressId: string;
}
