import { SettingService } from 'src/modules/settings';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { AbstractStorage } from './abstract-storage';
import { DiskStorageService } from './disk-storage.service';
import { S3StorageService } from './s3-storage.service';
import {
  IDeleteFileResponse, IDeleteFilesOptions, IFileUpload, IFileUploadResponse,
  IGetFileUrlOptions
} from '../interfaces';

@Injectable()
export class StorageService {
  constructor(
    @Inject(forwardRef(() => S3StorageService))
    private readonly s3StorageService: S3StorageService,
    @Inject(forwardRef(() => DiskStorageService))
    private readonly diskStorageService: DiskStorageService
  ) { }

  private getStorageEngine(engine?: string): AbstractStorage {
    if (engine === 'diskStorage') return this.diskStorageService;
    if (engine === 's3') return this.s3StorageService;
    // pick and select by default
    const s3Enabled = SettingService.getValueByKey(SETTING_KEYS.AWS_S3_ENABLE)
      && SettingService.getValueByKey(SETTING_KEYS.AWS_S3_ENABLE)
      && SettingService.getValueByKey(SETTING_KEYS.AWS_S3_ACCESS_KEY_ID)
      && SettingService.getValueByKey(SETTING_KEYS.AWS_S3_SECRET_ACCESS_KEY)
      && SettingService.getValueByKey(SETTING_KEYS.AWS_S3_REGION_NAME)
      && SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_ENDPOINT)
      && SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME);

    if (s3Enabled) return this.s3StorageService;

    return this.diskStorageService;
  }

  public async writeFile(options: IFileUpload): Promise<IFileUploadResponse> {
    const storageEngine = this.getStorageEngine(options.engine);
    // remove / at the first of key if any
    return storageEngine.writeFile(options);
  }

  public async deleteFiles({
    engine,
    keys
  }: IDeleteFilesOptions): Promise<IDeleteFileResponse> {
    const storageEngine = this.getStorageEngine(engine);
    await storageEngine.deleteFiles(keys);
    return {
      success: true
    };
  }

  public static async getFileUrl(key: string, options?: IGetFileUrlOptions) {
    const {
      engine = 'diskStorage'
    } = options || {};
    const storage = engine === 's3' ? new S3StorageService() : new DiskStorageService();

    const url = key && await storage.getFileUrl(key, options);
    return url;
  }
}
