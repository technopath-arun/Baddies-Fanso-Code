import { Module, forwardRef } from '@nestjs/common';
import { MongoDBModule } from 'src/kernel';
import { MongooseModule } from '@nestjs/mongoose';
import { ReportController } from './controllers/report.controller';
import { ReportService } from './services/report.service';
import { UserModule } from '../user/user.module';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { DeleteAssetsListener, DeleteUserReactionListener } from './listeners';
import { MailerModule } from '../mailer/mailer.module';
import { FeedModule } from '../feed/feed.module';
import { Report, ReportSchema } from './schemas/report.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Report.name,
        schema: ReportSchema
      }
    ]),
    MongoDBModule,
    forwardRef(() => MailerModule),
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => FeedModule)
  ],
  providers: [
    DeleteAssetsListener,
    DeleteUserReactionListener,
    ReportService
  ],
  controllers: [ReportController],
  exports: [ReportService]
})
export class ReportModule { }
