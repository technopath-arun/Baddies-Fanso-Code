import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { BlockCountryService, PerformerBlockService } from './services';
import {
  PerformerBlockController, AdminBlockController, BlockController
} from './controllers';
import { UserModule } from '../user/user.module';
import { MailerModule } from '../mailer/mailer.module';
import { UtilsModule } from '../utils/utils.module';
import {
  PerformerBlockCountry,
  PerformerBlockCountrySchema,
  PerformerBlockUser,
  PerformerBlockUserSchema,
  SiteBlockCountry,
  SiteBlockCountrySchema
} from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: SiteBlockCountry.name,
        schema: SiteBlockCountrySchema
      },
      {
        name: PerformerBlockUser.name,
        schema: PerformerBlockUserSchema
      },
      {
        name: PerformerBlockCountry.name,
        schema: PerformerBlockCountrySchema
      }
    ]),
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => UtilsModule),
    forwardRef(() => MailerModule)
  ],
  providers: [
    PerformerBlockService,
    BlockCountryService
  ],
  controllers: [
    BlockController,
    PerformerBlockController,
    AdminBlockController
  ],
  exports: [
    PerformerBlockService,
    BlockCountryService
  ]
})

export class BlockModule { }
