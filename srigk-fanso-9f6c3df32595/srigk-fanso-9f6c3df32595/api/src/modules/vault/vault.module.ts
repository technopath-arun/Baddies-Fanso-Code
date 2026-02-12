import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { FeedModule } from '../feed/feed.module';
import { FileModule } from '../file/file.module';
import { MessageModule } from '../message/message.module';
import { VaultController } from './controllers/vault.controller';
import { FileToVaultListener } from './listeners/file-vault.listener';
import { Vault, VaultSchema } from './schemas';
import { VaultService } from './services/vault.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Vault.name,
        schema: VaultSchema
      }
    ]),
    forwardRef(() => FileModule),
    forwardRef(() => AuthModule),
    forwardRef(() => MessageModule),
    forwardRef(() => FeedModule)
  ],
  providers: [FileToVaultListener, VaultService],
  controllers: [VaultController],
  exports: []
})
export class VaultModule { }
