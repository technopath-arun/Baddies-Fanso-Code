import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SubscriptionController } from './controllers/subscription.controller';
import { SubscriptionService } from './services/subscription.service';
import { TransactionSubscriptionListener } from './listeners/transaction-update.listener';
import { UserModule } from '../user/user.module';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { MailerModule } from '../mailer/mailer.module';
import { Subscription, SubscriptionSchema } from './schemas/subscription.schema';
import { CountSubscriptionStatsJob } from './jobs/count-subscription-stats.job';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Subscription.name,
        schema: SubscriptionSchema
      }
    ]),
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => MailerModule)
  ],
  providers: [
    SubscriptionService,
    TransactionSubscriptionListener,
    CountSubscriptionStatsJob
  ],
  controllers: [SubscriptionController],
  exports: [SubscriptionService]
})
export class SubscriptionModule { }
