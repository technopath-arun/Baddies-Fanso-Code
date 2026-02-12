import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { MongooseModule } from '@nestjs/mongoose';
import { RedisModule } from '@nestjs-modules/ioredis';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { SettingModule } from './modules/settings/setting.module';
import { MailerModule } from './modules/mailer/mailer.module';
import { PostModule } from './modules/post/post.module';
import { FileModule } from './modules/file/file.module';
import { PerformerModule } from './modules/performer/performer.module';
import { UtilsModule } from './modules/utils/utils.module';
import { PerformerAssetsModule } from './modules/performer-assets/performer-assets.module';
import { CommentModule } from './modules/comment/comment.module';
import { ReactionModule } from './modules/reaction/reaction.module';
import { PaymentModule } from './modules/payment/payment.module';
import { SubscriptionModule } from './modules/subscription/subscription.module';
import { BannerModule } from './modules/banner/banner.module';
import { MessageModule } from './modules/message/message.module';
import { SocketModule } from './modules/socket/socket.module';
import { CouponModule } from './modules/coupon/coupon.module';
import { FeedModule } from './modules/feed/feed.module';
import { ContactModule } from './modules/contact/contact.module';
import { StreamModule } from './modules/stream/stream.module';
import { StatisticsModule } from './modules/statistics/statistic.module';
import { PayoutRequestModule } from './modules/payout-request/payout.module';
import { OrderModule } from './modules/order/order.module';
import { BlockModule } from './modules/block/block.module';
import { ReportModule } from './modules/report/report.module';
import { FollowModule } from './modules/follow/follow.module';
import { CoreQueueModule } from './kernel';
import { DBLoggerModule } from './modules/logger';
import { DBLoggerModule2 } from './modules/logger/db-logger.module2';
import { VaultModule } from './modules/vault/vault.module';
import configuration from './config';
import { NotifcationModule } from './modules/notification/notifcation.module';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI),
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration]
    }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public')
    }),
    RedisModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => configService.get('redis'),
      inject: [ConfigService]
    }),
    CoreQueueModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const queue = configService.get('queue');
        return {
          redisConfig: queue.REDIS_QUEUE_CONFIG,
          useRedisCluster: queue.REDIS_QUEUE_USE_CLUSTER_MODE
        };
      },
      inject: [ConfigService]
    }),
    DBLoggerModule,
    DBLoggerModule2, // this is a separate module to show db log to admin panel
    AuthModule,
    UserModule,
    PostModule,
    SettingModule,
    MailerModule,
    FileModule,
    UtilsModule,
    PerformerModule,
    PerformerAssetsModule,
    CommentModule,
    ReactionModule,
    PaymentModule,
    SubscriptionModule,
    BannerModule,
    SocketModule,
    MessageModule,
    CouponModule,
    FeedModule,
    StreamModule,
    ContactModule,
    StatisticsModule,
    PayoutRequestModule,
    OrderModule,
    BlockModule,
    ReportModule,
    FollowModule,
    VaultModule,
    NotifcationModule
  ],
  controllers: [AppController],
  providers: [AppService]
})
export class AppModule { }

export default AppModule;
