import { Module, forwardRef } from '@nestjs/common';
import { UtilsModule } from 'src/modules/utils/utils.module';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import {
  CategoryService, CategorySearchService, PerformerService, PerformerSearchService
} from './services';
import {
  CategoryController, AdminCategoryController, AdminPerformerController, PerformerController
} from './controllers';
import { UserModule } from '../user/user.module';
import { FileModule } from '../file/file.module';
import { PerformerAssetsModule } from '../performer-assets/performer-assets.module';
import { ReactionModule } from '../reaction/reaction.module';
import { MailerModule } from '../mailer/mailer.module';
import { BlockModule } from '../block/block.module';
import {
  PerformerAssetsListener,
  PerformerConnectedListener,
  UpdatePerformerDocumentStatusListener,
  CategoryDeletedListener,
  UpdatePerformerFreeSubscriptionSettingListener,
  PerformerSubscriptionStatsListener
} from './listeners';
import { FollowModule } from '../follow/follow.module';
import {
  BankingSetting,
  BankingSettingSchema,
  Category,
  CategorySchema,
  PaymentGatewaySetting,
  PaymentGatewaySettingSchema,
  Performer,
  PerformerSchema
} from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Performer.name,
        schema: PerformerSchema
      },
      {
        name: Category.name,
        schema: CategorySchema
      },
      {
        name: BankingSetting.name,
        schema: BankingSettingSchema
      },
      {
        name: PaymentGatewaySetting.name,
        schema: PaymentGatewaySettingSchema
      }
    ]),
    // inject user module because we request guard from auth, need to check and fix dependencies if not needed later
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => FileModule),
    forwardRef(() => SubscriptionModule),
    forwardRef(() => PerformerAssetsModule),
    forwardRef(() => UtilsModule),
    forwardRef(() => MailerModule),
    forwardRef(() => ReactionModule),
    forwardRef(() => BlockModule),
    forwardRef(() => FollowModule)
  ],
  providers: [
    CategoryService,
    CategorySearchService,
    PerformerService,
    PerformerSearchService,
    PerformerAssetsListener,
    PerformerConnectedListener,
    UpdatePerformerDocumentStatusListener,
    CategoryDeletedListener,
    UpdatePerformerFreeSubscriptionSettingListener,
    PerformerSubscriptionStatsListener
  ],
  controllers: [
    CategoryController,
    AdminCategoryController,
    AdminPerformerController,
    PerformerController
  ],
  exports: [
    PerformerService,
    PerformerSearchService
  ]
})
export class PerformerModule { }
