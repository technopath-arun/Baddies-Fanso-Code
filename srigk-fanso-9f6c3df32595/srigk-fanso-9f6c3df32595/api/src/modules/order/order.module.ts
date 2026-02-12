import {
  Module, forwardRef
} from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { OrderService, ShippingAddressService } from './services';
import { OrderController, ShippingAddressController } from './controllers';
import { OrderListener } from './listeners';
import { UserModule } from '../user/user.module';
import { TokenTransactionModule } from '../token-transaction/token-transaction.module';
import { PerformerAssetsModule } from '../performer-assets/performer-assets.module';
import { MailerModule } from '../mailer/mailer.module';
import { FileModule } from '../file/file.module';
import {
  Order, OrderSchema, ShippingAddress, ShippingAddressSchema
} from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Order.name,
        schema: OrderSchema
      },
      {
        name: ShippingAddress.name,
        schema: ShippingAddressSchema
      }
    ]),
    forwardRef(() => AuthModule),
    forwardRef(() => UserModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => PerformerAssetsModule),
    forwardRef(() => TokenTransactionModule),
    forwardRef(() => MailerModule),
    forwardRef(() => FileModule)
  ],
  providers: [
    OrderService,
    OrderListener,
    ShippingAddressService
  ],
  controllers: [
    OrderController,
    ShippingAddressController
  ],
  exports: [
    OrderService
  ]
})
export class OrderModule { }
