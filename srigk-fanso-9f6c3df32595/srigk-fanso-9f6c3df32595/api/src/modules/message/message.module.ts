import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { UserModule } from '../user/user.module';
import { FileModule } from '../file/file.module';
import { PerformerModule } from '../performer/performer.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { SocketModule } from '../socket/socket.module';
import {
  MessageListener,
  DeleteUserMessageListener,
  NewSubscriptionListener
} from './listeners';
import {
  ConversationService,
  MessageService,
  NotificationMessageService,
  StreamMessageService
} from './services';
import { BlockModule } from '../block/block.module';
import { UtilsModule } from '../utils/utils.module';
import { StreamModule } from '../stream/stream.module';
import {
  Conversation,
  ConversationSchema,
  Message,
  MessageSchema,
  NotificationMessage,
  NotificationMessageSchema
} from './schemas';
import {
  MessageController,
  StreamMessageController,
  StreamConversationController,
  ConversationController
} from './controllers';
import { FollowModule } from '../follow/follow.module';
import { MailerModule } from '../mailer/mailer.module';
import { TokenTransactionModule } from '../token-transaction/token-transaction.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Conversation.name,
        schema: ConversationSchema
      },
      {
        name: Message.name,
        schema: MessageSchema
      },
      {
        name: Conversation.name,
        schema: ConversationSchema
      },
      {
        name: NotificationMessage.name,
        schema: NotificationMessageSchema
      }
    ]),
    SocketModule,
    forwardRef(() => UserModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => AuthModule),
    forwardRef(() => UtilsModule),
    forwardRef(() => FileModule),
    forwardRef(() => SubscriptionModule),
    forwardRef(() => BlockModule),
    forwardRef(() => StreamModule),
    forwardRef(() => FollowModule),
    forwardRef(() => MailerModule),
    forwardRef(() => TokenTransactionModule)
  ],
  providers: [
    ConversationService,
    MessageService,
    StreamMessageService,
    NotificationMessageService,
    MessageListener,
    DeleteUserMessageListener,
    NewSubscriptionListener
  ],
  controllers: [
    ConversationController,
    StreamConversationController,
    MessageController,
    StreamMessageController
  ],
  exports: [ConversationService, StreamMessageService, MessageService]
})
export class MessageModule {}
