import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserDto } from 'src/modules/user/dtos';

export class OrderDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.transactionId)
  transactionId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  performerInfo: Partial<PerformerDto>;

  @Expose()
  @Transform(({ obj }) => obj.userId)
  userId: ObjectId;

  @Expose()
  userInfo: Partial<UserDto>;

  @Expose()
  orderNumber: string;

  @Expose()
  shippingCode: string;

  @Expose()
  @Transform(({ obj }) => obj.productId)
  productId: ObjectId;

  @Expose()
  productInfo: Record<string, any>;

  @Expose()
  quantity: number;

  @Expose()
  unitPrice: number;

  @Expose()
  totalPrice: number;

  @Expose()
  deliveryAddress: string;

  @Expose()
  deliveryStatus: string;

  @Expose()
  @Transform(({ obj }) => obj.deliveryAddressId)
  deliveryAddressId: ObjectId;

  @Expose()
  userNote: string;

  @Expose()
  phoneNumber: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(OrderDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformerInfo(performer: PerformerDto) {
    if (!performer) this.performerInfo = null;
    else this.performerInfo = performer.toPublicResponse();
  }

  setUserInfo(user: UserDto) {
    if (!user) this.userInfo = null;
    else this.userInfo = user.toPublicResponse();
  }

  setProductInfo(product: any) {
    this.productInfo = product;
  }
}
