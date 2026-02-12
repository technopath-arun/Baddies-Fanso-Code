import { Module, forwardRef } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import * as https from 'https';
import { SubscriptionModule } from 'src/modules/subscription/subscription.module';
import { MongooseModule } from '@nestjs/mongoose';
import { PerformerModule } from '../performer/performer.module';
import { AuthModule } from '../auth/auth.module';
import { StreamService, AgoraService } from './services';
import { AgoraController, StreamController } from './controllers';
import { MessageModule } from '../message/message.module';
import { SocketModule } from '../socket/socket.module';
import { PublicStreamWsGateway } from './gateways';
import { StreamConnectListener } from './listeners';
import { PaymentModule } from '../payment/payment.module';
import { UserModule } from '../user/user.module';
import { TokenTransactionModule } from '../token-transaction/token-transaction.module';
import { FollowModule } from '../follow/follow.module';
import { MailerModule } from '../mailer/mailer.module';
import { Stream, StreamSchema } from './schemas';
import { UtilsModule } from '../utils/utils.module';
import { BlockModule } from '../block/block.module';

const agent = new https.Agent({
  rejectUnauthorized: process.env.REJECT_UNAUTHORIZED !== 'false'
});

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Stream.name,
        schema: StreamSchema
      }
    ]),
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
      httpsAgent: agent
    }),
    forwardRef(() => UserModule),
    forwardRef(() => SubscriptionModule),
    forwardRef(() => MessageModule),
    forwardRef(() => SocketModule),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => MessageModule),
    forwardRef(() => PaymentModule),
    forwardRef(() => TokenTransactionModule),
    forwardRef(() => FollowModule),
    forwardRef(() => MailerModule),
    forwardRef(() => UtilsModule),
    forwardRef(() => BlockModule)
  ],
  providers: [
    StreamService,
    AgoraService,
    StreamConnectListener,
    PublicStreamWsGateway
  ],
  controllers: [StreamController, AgoraController],
  exports: [StreamService]
})
export class StreamModule { }
