import { ObjectCannedACL } from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';

export interface IFileSize {
  width?: number;
  height?: number;
  // jpg, png
  format?: string;
  // 70, 80...
  quality?: number;
}

export interface IFileUploadOptions {
  /**
   * internal file type such as avatar, feed-image, etc...
   */
  type: string;
  /**
   * who upload
   */
  uploadedBy?: string;
  // options for photos only
  sizes?: IFileSize[]
}

export interface IMulterFileUpload {
  /**
   * multipart/form-data field upload name
   */
  fieldname: string;
  /**
   * eg 'abc.tif'
   */
  originalname: string;
  /**
   * eg '7bit'
   */
  encoding: string;
  /**
   * eg 'image/tiff'
   */
  mimetype: string;
  /**
   * absolute folder name. eg '/absolute/path/public'
   */
  destination: string;
  /**
   * eg 'q1pjq-abc.tif'
   */
  filename: string;
  /**
   * absolute path to the file '/absolute/path/public/q1pjq-abc.tif'
   */
  path: string;
  /**
   * size in bytes
   */
  size: number;
}

export interface IPresignedPostUploadOptions {
  /**
   * file to upload
   */
  key: string;
  /**
   * s3 bucket if any
   */
  bucket?: string;

  /**
   * public-read, authenticated-read. Default is authenticated read
   */
  acl?: ObjectCannedACL;

  /**
   * PUT or POST. Default is POST
   * with PUT method, we cannot control file name and file size, default is POST
   */
  method?: string;

  /**
   * expires in seconds, defaul 3600
   */
  expiresIn?: number;

  /**
   * max upload size in MB, default is 2048
   */
  maxUploadSizeInMB?: number;

  /**
   * folder to upload
   */
  startWith?: string;
}

export interface IGetSignedUrlOptions {
  /**
   * file to upload
   */
  key: string;
  /**
   * s3 bucket if any
   */
  bucket?: string;

  /**
   * expires in seconds, defaul 15 * 60
   */
  expiresIn?: number;
}

export interface IDeleteObjectOptions {
  /**
   * file to upload
   */
  key: string;
  /**
   * s3 bucket if any
   */
  bucket?: string;
}

export interface IDeleteObjectsOptions {
  /**
   * file to upload
   */
  keys: string[];
  /**
   * s3 bucket if any
   */
  bucket?: string;
}

export interface IUploadObjectOptions {
  /**
   * file to upload
   */
  key: string;
  /**
   * s3 bucket if any
   */
  bucket?: string;

  acl: ObjectCannedACL;

  body: Readable | Buffer | any;

  contentType?: string;
}

export interface IVideoStorage {
  /**
   * key file in bucket
   */
  key: string;
  bucket: string;
  url: string;
  acl: 'public-read' | 'authenticated-read';
  type: string;
  preset: string;
  width: string;
  height: string;
  /**
   * mp4, hls, etc...
   */
  format: string;
}

export interface IFileUpload {
  /**
   * absolute path to write
   */
  fromFile?: string;

  /**
   * base url path such as avatars, images, etc...
   */
  basePath?: string;

  /**
   * provide file name to be saved, if key is not provided, default path is base path + fileName
   */
  fileName?: string;

  /**
   * path to the file without public folder or s3 key
   */
  key: string;

  /**
   * original path
   */
  filePath?: string;

  /**
   * body if path is not provided
   */
  body?: Buffer | any;

  contentType?: string;

  acl?: ObjectCannedACL;

  /**
   * rename/move file option, apply to disk storage
   */
  rename?: boolean;

  deleteOriginalFile?: boolean;

  engine?: 's3' | 'diskStorage';
}

export interface IFileUploadResponse {
  /**
   * path or location (full url of s3)
   */
  path: string;

  /**
   * absolute path to the file or s3 key file
   */
  absolutePath: string;

  key?: string;

  acl?: string;

  engine: 's3' | 'diskStorage';

  metadata?: Record<string, any>;
}

export interface IDeleteFileResponse {
  success: boolean;

  message?: string;

  error?: any;
}

export interface IDeleteFilesOptions {
  keys: string[];
  engine: 's3' | 'distStorage';
}

export interface IGetFileUrlOptions {
  authenticated?: boolean;
  expiresIn?: number;
  bucket?: string;
  engine?: string;
  /**
   * option to force download
   */
  download?: boolean;
}
