import { getConfig } from 'src/kernel';
import { isUrl } from 'src/kernel/helpers/string.helper';
import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { StorageService } from '../services/storage.service';

export class FileDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  type: string; // video, podcast, file, etc...

  @Expose()
  name: string;

  @Expose()
  description: string;

  @Expose()
  mimeType: string;

  @Expose()
  server: string; // eg: local, aws, etc... we can create a helper to filter and get direct link

  @Expose()
  path: string; // path of key in local or server

  @Expose()
  absolutePath: string;

  @Expose()
  width: number; // for video, img

  @Expose()
  height: number; // for video, img

  @Expose()
  duration: number; // for video, podcast

  @Expose()
  size: number; // in byte

  @Expose()
  status: string;

  @Expose()
  encoding: string;

  @Expose()
  @Transform(({ obj }) => obj.thumbnails)
  thumbnails: Array<{
    absolutePath?: string;
    path?: string;
    width?: number;
    height?: number;
  }>;

  @Expose()
  @Transform(({ obj }) => obj.refItems)
  refItems: Array<{
    itemType: string;
    itemId: ObjectId;
  }>;

  @Expose()
  acl: string;

  @Expose()
  @Transform(({ obj }) => obj.metadata)
  metadata: Record<string, any>;

  @Expose()
  @Transform(({ obj }) => obj.createdBy)
  createdBy: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.updatedBy)
  updatedBy: ObjectId;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  @Expose()
  isVault: boolean;

  @Expose()
  hash: string;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(FileDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  public getPublicPath() {
    if (this.absolutePath) {
      return this.absolutePath.replace(getConfig('file').publicDir, '');
    }

    return this.path || '';
  }

  public async getUrl(authenticated = false, options: Record<string, any> = {}): Promise<string> {
    const {
      expiresIn = 60 * 60,
      download = false
    } = options || {};
    // if it is public read, we won't provide authenticated due to cache option?
    const overwriteAuth = !(authenticated && this.acl === 'public-read');
    return StorageService.getFileUrl(this.path, {
      authenticated: overwriteAuth, // TODO - shold check me
      expiresIn,
      download,
      engine: this.server
    });
  }

  public async getThumbnails(): Promise<string[]> {
    if (!this.thumbnails || !this.thumbnails.length) {
      return [];
    }

    const thumbs = await this.thumbnails.reduce(async (cb, t) => {
      const results = await cb;
      if (isUrl(t.path)) {
        results.push(t.path);
        return results;
      }

      // if it is public read, we won't provide authenticated due to cache option?
      const overwriteAuth = this.acl !== 'public-read';
      const url = await StorageService.getFileUrl(t.path, {
        authenticated: overwriteAuth,
        expiresIn: 60 * 60,
        engine: this.server
      });
      results.push(url);
      return results;
    }, [] as any);
    return thumbs;
  }

  static getPublicUrl(filePath: string): string {
    if (!filePath) return '';
    if (isUrl(filePath)) return filePath;
    return new URL(filePath, getConfig('app').baseUrl).href;
  }

  public isVideo() {
    return (this.mimeType || '').toLowerCase().includes('video');
  }

  public isImage() {
    return (this.mimeType || '').toLowerCase().includes('image') || (this.mimeType || '').toLowerCase().includes('photo');
  }

  public isAudio() {
    return (this.mimeType || '').toLowerCase().includes('audio') || (this.mimeType || '').toLowerCase().includes('video');
  }

  // TODO - double check me for file response
  public toResponse() {
    const data = { ...this };
    delete data.absolutePath;
    delete data.path;
    return data;
  }

  public async toPublicResponse(options?: {
    canView?: boolean,
    showThumbnails?: boolean;
  }) {
    const {
      canView = false,
      showThumbnails = true
    } = options || {};
    return {
      _id: this._id,
      type: this.type,
      name: this.name,
      mimeType: this.mimeType,
      width: this.width,
      height: this.height,
      duration: this.duration,
      url: await this.getUrl(canView),
      status: this.status,
      thumbnails: showThumbnails ? await this.getThumbnails() : []
    };
  }
}
