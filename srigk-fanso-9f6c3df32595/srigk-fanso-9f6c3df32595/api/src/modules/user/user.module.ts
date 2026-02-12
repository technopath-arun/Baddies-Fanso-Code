import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  UserController,
  AvatarController,
  AdminUserController,
  AdminAvatarController
} from './controllers';
import { UserService, UserSearchService } from './services';
import { AuthModule } from '../auth/auth.module';
import { FileModule } from '../file/file.module';
import { UserConnectedListener, UserSubscriptionStatsListener } from './listeners';
import { PerformerModule } from '../performer/performer.module';
import { BlockModule } from '../block/block.module';
import { User, UserSchema } from './schemas/user.schema';
import { SubscriptionModule } from '../subscription/subscription.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: User.name,
        schema: UserSchema
      }
    ]),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => FileModule),
    forwardRef(() => BlockModule),
    forwardRef(() => SubscriptionModule)
  ],
  providers: [
    UserService,
    UserSearchService,
    UserConnectedListener,
    UserSubscriptionStatsListener
  ],
  controllers: [
    UserController,
    AvatarController,
    AdminUserController,
    AdminAvatarController
  ],
  exports: [UserService, UserSearchService]
})
export class UserModule { }
