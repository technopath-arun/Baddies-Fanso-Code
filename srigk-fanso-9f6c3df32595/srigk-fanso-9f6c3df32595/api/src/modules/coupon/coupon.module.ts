import { Module, forwardRef } from '@nestjs/common';
import { PaymentModule } from 'src/modules/payment/payment.module';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { CouponService, CouponSearchService } from './services';
import { AdminCouponController, CouponController } from './controllers';
import { UpdateCouponUsesListener } from './listeners/coupon-used-listenter';
import { PerformerModule } from '../performer/performer.module';
import { MailerModule } from '../mailer/mailer.module';
import { UserModule } from '../user/user.module';
import { Coupon, CouponSchema } from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Coupon.name,
        schema: CouponSchema
      }
    ]),
    forwardRef(() => PerformerModule),
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => PaymentModule),
    forwardRef(() => MailerModule)
  ],
  providers: [CouponService, CouponSearchService, UpdateCouponUsesListener],
  controllers: [AdminCouponController, CouponController],
  exports: [CouponService, CouponSearchService]
})
export class CouponModule { }
