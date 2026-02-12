import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { FileController } from './controllers/file.controller';
import {
  FileService, FileVideoService, AudioFileService, ImageService
} from './services';
import { File, FileSchema } from './schemas';
import { StorageService } from './services/storage.service';
import { DiskStorageService } from './services/disk-storage.service';
import { S3StorageService } from './services/s3-storage.service';
import { SettingModule } from '../settings/setting.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: File.name,
        schema: FileSchema
      }
    ]),
    forwardRef(() => AuthModule),
    forwardRef(() => SettingModule)

  ],
  providers: [
    FileService,
    ImageService,
    FileVideoService,
    AudioFileService,
    StorageService,
    S3StorageService,
    DiskStorageService
  ],
  controllers: [FileController],
  exports: [
    FileService
  ]
})
export class FileModule { }
