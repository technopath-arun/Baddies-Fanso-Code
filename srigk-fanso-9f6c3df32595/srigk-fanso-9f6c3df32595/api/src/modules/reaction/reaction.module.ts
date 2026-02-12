import { Module, forwardRef } from '@nestjs/common';
import { FeedModule } from 'src/modules/feed/feed.module';
import { MongooseModule } from '@nestjs/mongoose';
import { ReactionController } from './controllers/reaction.controller';
import { ReactionService } from './services/reaction.service';
import { UserModule } from '../user/user.module';
import { AuthModule } from '../auth/auth.module';
import { PerformerModule } from '../performer/performer.module';
import { PerformerAssetsModule } from '../performer-assets/performer-assets.module';
import { DeletePerformerReactionListener, DeleteAssetsListener } from './listeners';
import { FileModule } from '../file/file.module';
import { FollowModule } from '../follow/follow.module';
import { React, ReactSchema } from './schemas/reaction.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: React.name,
        schema: ReactSchema
      }
    ]),
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => PerformerModule),
    forwardRef(() => PerformerAssetsModule),
    forwardRef(() => FeedModule),
    forwardRef(() => FileModule),
    forwardRef(() => FollowModule)
  ],
  providers: [ReactionService, DeletePerformerReactionListener, DeleteAssetsListener],
  controllers: [ReactionController],
  exports: [ReactionService]
})
export class ReactionModule { }
