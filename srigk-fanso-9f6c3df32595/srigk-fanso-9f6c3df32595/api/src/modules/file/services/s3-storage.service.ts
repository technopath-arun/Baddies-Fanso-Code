import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  GetObjectCommandInput,
  ListObjectsCommand, ListObjectsCommandInput, PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { Upload } from '@aws-sdk/lib-storage';

import { SettingService } from 'src/modules/settings';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { createReadStream, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { isUrl } from 'src/kernel/helpers/string.helper';
import { uniq } from 'lodash';
import { AbstractStorage } from './abstract-storage';
import {
  IDeleteFileResponse,
  IDeleteObjectOptions, IDeleteObjectsOptions, IFileUpload, IFileUploadResponse, IGetFileUrlOptions, IGetSignedUrlOptions, IPresignedPostUploadOptions, IUploadObjectOptions
} from '../interfaces';

@Injectable()
export class S3StorageService implements AbstractStorage {
  public static getS3Client() {
    const region = SettingService.getValueByKey(SETTING_KEYS.AWS_S3_REGION_NAME);
    let endpoint = SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_ENDPOINT) || `https://s3.${region}.amazonaws.com`;
    if (!endpoint.includes('https://')) endpoint = `https://${endpoint}`;
    return new S3Client({
      credentials: {
        accessKeyId: SettingService.getValueByKey(SETTING_KEYS.AWS_S3_ACCESS_KEY_ID),
        secretAccessKey: SettingService.getValueByKey(SETTING_KEYS.AWS_S3_SECRET_ACCESS_KEY)
      },
      region,
      // https://s3.${region}.amazonaws.com
      endpoint
    });
  }

  public async listObjects(
    params: ListObjectsCommandInput
  ) {
    const command = new ListObjectsCommand({
      Bucket: SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
      ...params
    });
    const s3Client = S3StorageService.getS3Client();

    return s3Client.send(command);
  }

  public async getObject(
    params: GetObjectCommandInput
  ) {
    const command = new GetObjectCommand({
      Bucket: SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
      ...params
    });

    const s3Client = S3StorageService.getS3Client();
    return s3Client.send(command);
  }

  public async deleteObject({
    key,
    bucket = null
  }: IDeleteObjectOptions) {
    const command = new DeleteObjectCommand({
      Bucket: bucket || SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
      Key: key
    });
    const s3Client = S3StorageService.getS3Client();
    return s3Client.send(command);
  }

  public async deleteObjects({
    bucket = null,
    keys
  }: IDeleteObjectsOptions) {
    const command = new DeleteObjectsCommand({
      Bucket: bucket || SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
      Delete: {
        Objects: keys.map((k) => ({ Key: k }))
      }
    });

    const s3Client = S3StorageService.getS3Client();
    return s3Client.send(command);
  }

  public async getSignedUrl({
    key,
    bucket = null,
    expiresIn = 15 * 60
  }: IGetSignedUrlOptions): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: bucket || SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
      Key: key
    });
    const s3Client = S3StorageService.getS3Client();
    return getSignedUrl(s3Client, command, { expiresIn });
  }

  public async upload({
    key,
    bucket = null,
    acl = 'authenticated-read',
    body,
    contentType
  }: IUploadObjectOptions) {
    const s3Client = S3StorageService.getS3Client();
    const uploadResponse = new Upload({
      client: s3Client,
      params: {
        Key: key,
        Bucket: bucket || SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
        ACL: acl,
        Body: body,
        ContentType: contentType
      }
    });
    const response = await uploadResponse.done();
    return response;
  }

  public async getPresignedUploadUrl(options: IPresignedPostUploadOptions) {
    const {
      method = 'POST',
      acl = 'authenticated-read',
      expiresIn = 3600,
      maxUploadSizeInMB = 2048,
      startWith = '',
      key
    } = options;

    const bucket = SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME);
    const s3Client = S3StorageService.getS3Client();
    if (method.toUpperCase() === 'PUT') {
      const command = new PutObjectCommand({
        Key: key,
        ACL: acl,
        Bucket: bucket
      });
      const url = await getSignedUrl(s3Client, command, {
        expiresIn
      });
      return {
        url
      };
    }

    /**
     * https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/modules/_aws_sdk_s3_presigned_post.html
     */
    const conditions = [
      { acl },
      { bucket },
      [
        'starts-with',
        '$key',
        startWith
      ],
      [
        // in bytes
        'content-length-range',
        0,
        maxUploadSizeInMB * 1024 * 1024
      ]
    ] as any;
    const { url, fields } = await createPresignedPost(s3Client, {
      Bucket: bucket,
      Key: key,
      Conditions: conditions,
      Fields: { acl },
      Expires: expiresIn
    });
    return {
      url,
      fields
    };
  }

  public static async getSignedUrl({
    key,
    bucket = null,
    expiresIn = 60 * 60
  }: IGetSignedUrlOptions): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: bucket || SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
      Key: key
    });
    const s3Client = S3StorageService.getS3Client();
    return getSignedUrl(s3Client, command, { expiresIn });
  }

  public static async getUrl({
    key,
    bucket = null,
    expiresIn = null
  }: IGetSignedUrlOptions): Promise<string> {
    if (!expiresIn) {
      // `https://bucket.s3.amazonaws.com/path`
      const region = SettingService.getValueByKey(SETTING_KEYS.AWS_S3_REGION_NAME);
      let endpoint = SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_ENDPOINT) || `https://s3.${region}.amazonaws.com`;
      if (!endpoint.includes('https://')) endpoint = `https://${endpoint}`;

      const bk = bucket || SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME);
      const newKey = key.charAt(0) === '/' ? key.substring(1) : key;
      const url = new URL(`${bk}/${newKey}`, `${endpoint}`);
      return url.href;
    }

    return S3StorageService.getSignedUrl({
      key,
      bucket,
      expiresIn
    });
  }

  public async writeFile({
    fromFile,
    basePath,
    fileName,
    key,
    acl = 'public-read',
    body,
    deleteOriginalFile = false,
    contentType
  }: IFileUpload): Promise<IFileUploadResponse> {
    let fromAbsolutePath = fromFile;
    if (!body && !fromFile) fromAbsolutePath = join(basePath, fileName);

    if (!body && !existsSync(fromAbsolutePath)) throw new Error(`File not found ${fromAbsolutePath}`);
    const fileStream = body || createReadStream(fromAbsolutePath);
    // replace the first char, if it is / -> remove it. example /videos/file.mp4 -> videos/file.mp4
    const newKey = key.charAt(0) === '/' ? key.substring(1) : key;

    const response = await this.upload({
      key: newKey,
      acl: acl || 'public-read',
      body: fileStream,
      contentType
    });
    // delete original file if any
    if (deleteOriginalFile && fromAbsolutePath && existsSync(fromAbsolutePath)) unlinkSync(fromAbsolutePath);

    return {
      path: response.Location,
      absolutePath: response.Key,
      acl: acl || 'public-read',
      key: newKey,
      engine: 's3',
      metadata: {
        bucket: SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_NAME),
        endpoint: SettingService.getValueByKey(SETTING_KEYS.AWS_S3_BUCKET_ENDPOINT)
      }
    };
  }

  // todo - add bucket options
  async deleteFile(key: string): Promise<IDeleteFileResponse> {
    const key1 = isUrl(key) ? new URL(key).pathname : key;
    const key2 = key1.charAt(0) === '/' ? key.substring(1) : key1;
    await this.deleteObjects({
      keys: [
        key1,
        key2
      ]
    });
    return {
      success: true
    };
  }

  async deleteFiles(keys: string[]): Promise<IDeleteFileResponse> {
    const deleteKeys = keys.reduce((results, key) => {
      const key1 = isUrl(key) ? new URL(key).pathname : key;
      const key2 = key1.charAt(0) === '/' ? key.substring(1) : key1;

      results.push(key1, key2);
      return results;
    }, []);
    await this.deleteObjects({
      keys: uniq(deleteKeys)
    });
    return {
      success: true
    };
  }

  async getFileUrl(key: string, options: IGetFileUrlOptions): Promise<string> {
    const {
      authenticated,
      bucket,
      expiresIn
    } = options || {};

    const pathname = isUrl(key) ? new URL(key).pathname : key;
    const newKey = pathname.charAt(0) === '/' ? pathname.substring(1) : key;
    if (!authenticated) {
      return S3StorageService.getUrl({
        key: newKey,
        bucket
      });
    }

    return S3StorageService.getSignedUrl({
      key: newKey,
      expiresIn,
      bucket
    });
  }
}
