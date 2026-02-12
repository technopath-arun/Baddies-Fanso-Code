import { Module, forwardRef } from '@nestjs/common';
import { FeedModule } from 'src/modules/feed/feed.module';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { PerformerAssetsModule } from '../performer-assets/performer-assets.module';
import { FileModule } from '../file/file.module';
import { MailerModule } from '../mailer/mailer.module';
import {
  TokenTransactionSearchService, TokenTransactionService
} from './services';
import {
  PaymentTokenController, AdminPaymentTokenController
} from './controllers';
import { SocketModule } from '../socket/socket.module';
import { PaymentTokenListener } from './listeners';
import { SubscriptionModule } from '../subscription/subscription.module';
import { StreamModule } from '../stream/stream.module';
import { UserModule } from '../user/user.module';
import { MessageModule } from '../message/message.module';
import { TokenTransaction, TokenTransactionSchema } from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: TokenTransaction.name,
        schema: TokenTransactionSchema
      }
    ]),
    forwardRef(() => AuthModule),
    forwardRef(() => UserModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => PerformerAssetsModule),
    forwardRef(() => FileModule),
    forwardRef(() => MailerModule),
    forwardRef(() => SocketModule),
    forwardRef(() => FeedModule),
    forwardRef(() => SubscriptionModule),
    forwardRef(() => StreamModule),
    forwardRef(() => MessageModule)
  ],
  providers: [
    TokenTransactionService,
    TokenTransactionSearchService,
    TokenTransactionService,
    PaymentTokenListener
  ],
  controllers: [
    PaymentTokenController,
    AdminPaymentTokenController
  ],
  exports: [
    TokenTransactionService,
    TokenTransactionSearchService,
    TokenTransactionService
  ]
})
export class TokenTransactionModule { }
