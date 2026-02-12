import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FollowController } from './controllers/follow.controller';
import { FollowService } from './services/follow.service';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { DeletePerformerFollowListener } from './listeners/user-delete.listener';
import { UserModule } from '../user/user.module';
import { MailerModule } from '../mailer/mailer.module';
import { Follow, FollowSchema } from './schemas';

// TODO - move subscription and follow to connection module
@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Follow.name,
        schema: FollowSchema
      }
    ]),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => UserModule),
    forwardRef(() => MailerModule)
  ],
  providers: [
    FollowService,
    DeletePerformerFollowListener
  ],
  controllers: [FollowController],
  exports: [FollowService]
})
export class FollowModule { }
