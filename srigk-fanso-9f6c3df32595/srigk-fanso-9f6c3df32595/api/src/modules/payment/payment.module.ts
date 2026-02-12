import {
  Module, forwardRef, NestModule, MiddlewareConsumer
} from '@nestjs/common';
import { CouponModule } from 'src/modules/coupon/coupon.module';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { MailerModule } from '../mailer/mailer.module';
import {
  CCBillService, PaymentService, PaymentSearchService,
  StripeService, CustomerCardService, WebhooksPaymentService
} from './services';
import {
  PaymentController, AdminPaymentTransactionController, PaymentTransactionController,
  CancelSubscriptionController, PaymentWebhookController,
  StripeController, PaymentCardController
} from './controllers';
import { TransactionMailerListener, UpdateUserBalanceListener, SettingsUpdatedListener } from './listeners';
import { UserModule } from '../user/user.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { SocketModule } from '../socket/socket.module';
import {
  PaymentCard,
  PaymentCardSchema,
  PaymentCustomer,
  PaymentCustomerSchema,
  PaymentTransaction,
  PaymentTransactionSchema,
  SubscriptionPlan,
  SubscriptionPlanSchema
} from './schemas';
import { RequestLoggerMiddleware } from '../logger/request-log.middleware';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: PaymentTransaction.name,
        schema: PaymentTransactionSchema
      },
      {
        name: PaymentCard.name,
        schema: PaymentCardSchema
      },
      {
        name: PaymentCustomer.name,
        schema: PaymentCustomerSchema
      },
      {
        name: SubscriptionPlan.name,
        schema: SubscriptionPlanSchema
      }
    ]),
    SocketModule,
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => CouponModule),
    forwardRef(() => MailerModule),
    forwardRef(() => SubscriptionModule),
    forwardRef(() => MailerModule)
  ],
  providers: [
    PaymentService,
    CCBillService,
    StripeService,
    PaymentSearchService,
    TransactionMailerListener,
    UpdateUserBalanceListener,
    SettingsUpdatedListener,
    CustomerCardService,
    WebhooksPaymentService
  ],
  controllers: [
    PaymentController,
    AdminPaymentTransactionController,
    PaymentTransactionController,
    StripeController,
    CancelSubscriptionController,
    PaymentWebhookController,
    PaymentCardController
  ],
  exports: [
    PaymentService,
    PaymentSearchService
  ]
})

export class PaymentModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestLoggerMiddleware)
      .forRoutes('/payment/*/callhook');
  }
}
