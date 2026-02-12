import { Module, forwardRef } from '@nestjs/common';
import { TokenTransactionModule } from 'src/modules/token-transaction/token-transaction.module';
import { MongooseModule } from '@nestjs/mongoose';
import { SocketModule } from '../socket/socket.module';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { PaymentModule } from '../payment/payment.module';
import { PerformerEarningController } from './controllers/performer-earning.controller';
import { AdminEarningController } from './controllers/admin-earning.controller';
import { EarningService } from './services/earning.service';
import { TransactionEarningListener, HandleDeleteItemListener } from './listeners';
import { UserModule } from '../user/user.module';
import { OrderModule } from '../order/order.module';
import { MailerModule } from '../mailer/mailer.module';
import { Earning, EarningSchema } from './schemas/earning.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Earning.name,
        schema: EarningSchema
      }
    ]),
    SocketModule,
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => PaymentModule),
    forwardRef(() => TokenTransactionModule),
    forwardRef(() => OrderModule),
    forwardRef(() => MailerModule)
  ],
  providers: [EarningService, TransactionEarningListener, HandleDeleteItemListener],
  controllers: [PerformerEarningController, AdminEarningController],
  exports: [EarningService]
})
export class EarningModule { }
