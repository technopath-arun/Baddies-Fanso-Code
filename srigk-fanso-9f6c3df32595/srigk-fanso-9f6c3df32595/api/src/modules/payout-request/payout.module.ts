import {
  Module, forwardRef
} from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { PayoutRequestService } from './services';
import {
  PayoutRequestController, AdminPayoutRequestController
} from './controllers';
import { PerformerModule } from '../performer/performer.module';
import { MailerModule } from '../mailer/mailer.module';
import { EarningModule } from '../earning/earning.module';
import { UpdatePayoutRequestListener } from './listeners';
import { PayoutRequest, PayoutRequestSchema } from './schemas/payout-request.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: PayoutRequest.name,
        schema: PayoutRequestSchema
      }
    ]),
    // inject user module because we request guard from auth, need to check and fix dependencies if not needed later
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => MailerModule),
    forwardRef(() => EarningModule)
  ],
  providers: [
    PayoutRequestService,
    UpdatePayoutRequestListener
  ],
  controllers: [
    PayoutRequestController,
    AdminPayoutRequestController
  ],
  exports: []
})
export class PayoutRequestModule { }
