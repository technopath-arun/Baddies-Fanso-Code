/* eslint-disable no-param-reassign */
/* eslint-disable no-restricted-syntax */
/* eslint-disable no-shadow */
/* eslint-disable no-await-in-loop */
import { ObjectCannedACL } from '@aws-sdk/client-s3';
import {
  HttpException,
  Injectable
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHash } from 'crypto';
import {
  createReadStream,
  existsSync,
  readFileSync,
  unlinkSync
} from 'fs';
import * as jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import { Model } from 'mongoose';
import {
  basename, dirname, join, parse
} from 'path';
import {
  EntityNotFoundException,
  QueueEvent,
  QueueMessageService,
  StringHelper,
  getConfig
} from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import {
  getFileName, getFilePath, isUrl, toPosixPath
} from 'src/kernel/helpers/string.helper';
import { UserDto } from 'src/modules/user/dtos';
import { FILE_TO_VAULT_CHANNEL } from 'src/modules/vault/constants';
import { S3ObjectCannelACL, Storage } from '../constants';
import { FileDto } from '../dtos';
import { IFileUploadOptions } from '../lib';
import { IMulterUploadedFile } from '../lib/multer/multer.utils';
import { File } from '../schemas';
import { AudioFileService } from './audio.service';
import { ImageService } from './image.service';
import { StorageService } from './storage.service';
import { FileVideoService } from './video.service';

const VIDEO_QUEUE_CHANNEL = 'VIDEO_PROCESS';
const AUDIO_QUEUE_CHANNEL = 'AUDIO_PROCESS';
const PHOTO_QUEUE_CHANNEL = 'PHOTO_PROCESS';

export const FILE_EVENT = {
  VIDEO_PROCESSED: 'VIDEO_PROCESSED',
  PHOTO_PROCESSED: 'PHOTO_PROCESSED',
  AUDIO_PROCESSED: 'AUDIO_PROCESSED'
};

@Injectable()
export class FileService {
  constructor(
    @InjectModel(File.name) private readonly FileModel: Model<File>,
    private readonly imageService: ImageService,
    private readonly videoService: FileVideoService,
    private readonly audioFileService: AudioFileService,
    private readonly queueEventService: QueueMessageService,
    private readonly config: ConfigService,
    private readonly storageService: StorageService
  ) {
    this.queueEventService.subscribe(
      VIDEO_QUEUE_CHANNEL,
      'PROCESS_VIDEO',
      this._processVideo.bind(this)
    );

    this.queueEventService.subscribe(
      AUDIO_QUEUE_CHANNEL,
      'PROCESS_AUDIO',
      this._processAudio.bind(this)
    );

    this.queueEventService.subscribe(
      PHOTO_QUEUE_CHANNEL,
      'PROCESS_PHOTO',
      this._processPhoto.bind(this)
    );
  }

  /**
   * get absolute path without file including public dir and non-public dir
   * @param uploadedPath
   * @returns
   */
  private getDirFromUploadedPath(uploadedPath = null) {
    const { publicDir } = getConfig('file'); // /public/file/path.ext
    const newUploadedPath = uploadedPath || publicDir;
    const path = newUploadedPath.replace(publicDir, ''); // /file/path.txt

    return {
      dir: toPosixPath(getFilePath(path)),
      absoluteDir: toPosixPath(getFilePath(newUploadedPath))
    };
  }

  public async findById(id: string | ObjectId): Promise<FileDto> {
    const model = await this.FileModel.findById(id);
    if (!model) return null;
    return FileDto.fromModel(model);
  }

  public async findByIds(ids: string[] | ObjectId[] | ObjectId[]): Promise<FileDto[]> {
    if (!ids.length) return [];
    const items = await this.FileModel.find({
      _id: {
        $in: ids
      }
    }).lean();

    return items.map((i) => FileDto.fromModel(i));
  }

  public async countByRefType(itemType: string): Promise<any> {
    const count = await this.FileModel.countDocuments({
      refItems: { $elemMatch: { itemType } }
    });
    return count;
  }

  public async findByRefType(
    itemType: string,
    limit: number,
    offset: number
  ): Promise<any> {
    const items = await this.FileModel
      .find({
        refItems: { $elemMatch: { itemType } }
      })
      .limit(limit)
      .skip(offset * limit);
    return items.map((item) => FileDto.fromModel(item));
  }

  public async createFromMulter(
    type: string,
    multerData: IMulterUploadedFile,
    fileUploadOptions?: IFileUploadOptions
  ): Promise<FileDto> {
    const options = { ...fileUploadOptions };

    const { metadata = {} } = multerData;
    const thumbnails = [];
    const fileId = new ObjectId().toString();
    const baseDir = this.getDirFromUploadedPath(multerData.path);
    const fileName = multerData.filename;
    const acl: any = multerData.acl || options.acl || 'public-read';
    const hash = await this.getFileHash(multerData.path);

    // get file metadata and save
    let width = null;
    let height = null;
    if (multerData.mimetype.includes('image')) {
      const imageMetadata = await this.imageService.getMetaData(multerData.path);
      width = imageMetadata.width;
      height = imageMetadata.height;

      if (options.uploadImmediately && options.generateThumbnail) {
        const thumbBuffer = await this.imageService.createThumbnail(
          multerData.path,
          options.thumbnailSize || { width: 450, height: null }
        ) as Buffer;
        // get size of the thumbnail
        const thumbnailMeta = await this.imageService.getMetaData(thumbBuffer);
        const thumbName = `${new Date().getTime()}_thumb.jpeg`;
        const key = `${baseDir.dir}/${fileId}/thumbnails/${thumbName}`;
        const uploaded = await this.storageService.writeFile({
          body: thumbBuffer,
          acl: 'public-read',
          key,
          contentType: 'image/webp' // thumbnail mimetype
        });
        thumbnails.push({
          width: thumbnailMeta.width,
          height: thumbnailMeta.height,
          path: uploaded.path,
          absolutePath: uploaded.absolutePath
        });
      }
    }
    // original file
    // TODO - check and create protected folder
    const mainFileKey = fileUploadOptions.acl !== 'public-read'
      ? `${baseDir.dir}/${fileId}/protected/${fileName}`
      : `${baseDir.dir}/${fileId}/${fileName}`;
    // upload file
    // if options.uploadImmediately is false, it means we won't process s3 upload if any
    // just create disk storage and upload
    const engine = options.uploadImmediately ? undefined : 'diskStorage';
    const uploaded = await this.storageService.writeFile({
      fromFile: multerData.path,
      basePath: baseDir.absoluteDir,
      fileName,
      acl,
      key: mainFileKey,
      rename: true,
      deleteOriginalFile: true,
      engine,
      contentType: multerData.mimetype
    });
    const data: Record<string, any> = {
      _id: fileId,
      type,
      name: parse(multerData.filename).name,
      description: '',
      mimeType: multerData.mimetype,
      server: uploaded.engine,
      path: uploaded.path,
      absolutePath: uploaded.absolutePath,
      acl,
      thumbnails,
      metadata: {
        ...metadata,
        ...(uploaded.metadata || {})
      },
      size: multerData.size,
      width,
      height,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: options.uploader ? options.uploader._id : null,
      updatedBy: options.uploader ? options.uploader._id : null,
      hash
    };

    const file = await this.FileModel.create(data);
    return FileDto.fromModel(file);
  }

  public async addRef(
    fileId: ObjectId | string,
    ref: {
      itemId: ObjectId;
      itemType: string;
    }
  ) {
    await this.FileModel.updateOne(
      { _id: fileId },
      {
        $addToSet: {
          refItems: ref
        }
      }
    );
  }

  private async removePhysicalFile(file: File | FileDto) {
    const keys: any = [
      {
        absolutePath: file.absolutePath,
        path: file.path
      },
      ...(file.thumbnails || [])
    ].reduce((res: string[], f) => {
      if (f.absolutePath && !isUrl(f.absolutePath)) res.push(f.absolutePath);
      if (f.path && !isUrl(f.path)) res.push(f.path);

      return res;
    }, []);
    await this.storageService.deleteFiles({
      keys,
      engine: file.server as any
    });
  }

  public async removeMany(fileIds: string[] | ObjectId[]) {
    const files = await this.FileModel.find({ _id: { $in: fileIds } }).lean();
    if (!files.length) {
      return false;
    }

    await files.reduce(async (cb, file) => {
      await cb;

      await this.FileModel.deleteOne({ _id: file._id });
      this.removePhysicalFile(file);
      return Promise.resolve();
    }, Promise.resolve());
    return true;
  }

  public async remove(fileId: string | ObjectId) {
    const file = await this.FileModel.findOne({ _id: fileId });
    if (!file) {
      return false;
    }
    await this.FileModel.deleteOne({ _id: file._id });
    await this.removePhysicalFile(file);
    return true;
  }

  public async deleteManyByRefIds(refIds: string[] | ObjectId[]) {
    if (!refIds.length) return;
    const files = await this.FileModel.find({
      refItems: {
        $elemMatch: {
          itemId: { $in: refIds }
        }
      }
    }).lean();
    await this.FileModel.deleteMany({ _id: files.map((f) => f._id) });
    // remove files
    await files.reduce(async (cb, file) => {
      await cb;
      await this.removePhysicalFile(file);
      return Promise.resolve();
    }, Promise.resolve());
  }

  public async removeIfNotHaveRef(fileId: string | ObjectId) {
    const file = await this.FileModel.findOne({ _id: fileId });
    if (!file) {
      return false;
    }

    if (file.refItems && file.refItems.length) {
      return false;
    }

    await this.FileModel.deleteOne({ _id: file._id });
    await this.removePhysicalFile(file);

    // TODO - fire event
    return true;
  }

  public async removeRefItem(fileId: ObjectId, ref: {
    itemType: string;
    itemId: ObjectId
  }) {
    await this.FileModel.updateOne(
      { _id: fileId },
      {
        $pull: {
          refItems: {
            itemId: ref.itemId,
            itemType: ref.itemType
          }
        }
      }
    );
  }

  // TODO - fix here, currently we just support local server, need a better solution if scale?
  /**
   * generate mp4 video & thumbnail
   * @param fileId
   * @param options
   */
  public async queueProcessVideo(
    fileId: string | ObjectId,
    user: UserDto,
    options?: {
      meta?: Record<string, any>;
      publishChannel?: string;
      size?: string; // 500x500
      count?: number; // num of thumbnails
    }
  ) {
    // add queue and convert file to mp4 and generate thumbnail
    const file = await this.FileModel.findOne({ _id: fileId });
    if (!file || file.status === 'processing') {
      return false;
    }
    await this.queueEventService.publish(
      VIDEO_QUEUE_CHANNEL,
      {
        eventName: 'processVideo',
        data: {
          file: FileDto.fromModel(file),
          options,
          user
        }
      }
    );
    return true;
  }

  private async _processVideo({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== 'processVideo') return;
    const fileData = event.data.file as FileDto;
    const { options = {}, user } = event.data;
    // get thumb of the file, then convert to mp4
    const { publicDir, videoDir } = getConfig('file');
    let videoPath = fileData.absolutePath;
    let { metadata = {} } = fileData;
    if (existsSync(fileData.absolutePath)) {
      videoPath = fileData.absolutePath;
    } else if (existsSync(join(publicDir, fileData.path))) {
      videoPath = join(publicDir, fileData.path);
    }

    try {
      if (!videoPath) {
        // eslint-disable-next-line no-throw-literal
        throw new Error(`File ${videoPath} cannot be found!`);
      }

      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'processing'
          }
        }
      );

      // convert to mp4 if it is not support html5
      const isSupportHtml5 = await this.videoService.isSupportHtml5(videoPath);
      let deleteOriginalFile = false;
      let respVideo = {
        toPath: videoPath,
        fileName: getFileName(videoPath, false)
      };
      if (!isSupportHtml5) {
        deleteOriginalFile = true;
        respVideo = await this.videoService.convert2Mp4(videoPath);
      }
      const meta = await this.videoService.getMetaData(respVideo.toPath);
      const videoMeta = meta.streams.find((s) => s.codec_type === 'video');
      const { width = null, height = null } = videoMeta || {};
      const respThumb = await this.videoService.createThumbs(respVideo.toPath, {
        toFolder: videoDir,
        size: options?.size || null,
        count: options?.count || 1
      });
      const thumbnails: any = [];
      // original file
      // videos will be saved in the same path of original, since we set policy from multer
      const mainFileKey = `${dirname(fileData.path)}/${basename(respVideo.toPath)}`;
      // upload file
      const uploaded = await this.storageService.writeFile({
        fromFile: respVideo.toPath,
        acl: fileData.acl as ObjectCannedACL,
        key: mainFileKey,
        rename: true,
        contentType: 'video/mp4'
      });
      if (respThumb.length) {
        await respThumb.reduce(async (cb, name) => {
          await cb;
          // from main key, ignore protected folder if any, set thumbnail as public?
          const key = `/videos/${fileData._id}/thumbnails/${name}`;
          const uploadedThumb = await this.storageService.writeFile({
            // TODO - check me
            fromFile: join(videoDir, name),
            key,
            acl: 'public-read',
            contentType: 'image/webp',
            rename: true,
            deleteOriginalFile: true
          });
          const thumbnailMeta = await this.imageService.getMetaData(uploadedThumb.absolutePath);
          thumbnails.push({
            path: uploadedThumb.path,
            absolutePath: uploadedThumb.absolutePath,
            width: thumbnailMeta.width,
            height: thumbnailMeta.height
          });
          return Promise.resolve();
        }, Promise.resolve());
      }
      metadata = {
        ...metadata,
        ...(uploaded.metadata || {})
      };

      if (uploaded.engine !== 'diskStorage') deleteOriginalFile = true;
      // remove old file
      if (deleteOriginalFile && existsSync(videoPath)) unlinkSync(videoPath);
      const data = {
        status: 'finished',
        absolutePath: uploaded.absolutePath,
        path: uploaded.path,
        thumbnails,
        duration: parseInt(meta.format.duration, 10),
        metadata,
        server: uploaded.engine,
        width,
        height
      };
      await this.createVideoVaultFile({
        ...fileData, ...data
      } as FileDto, user);
      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: data
        }
      );
    } catch (e) {
      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'error',
            error: e?.stack || e
          }
        }
      );
      throw new HttpException(e, 500);
    } finally {
      // TODO - fire event to subscriber
      if (options.publishChannel) {
        await this.queueEventService.publish(
          options.publishChannel,
          {
            eventName: FILE_EVENT.VIDEO_PROCESSED,
            data: {
              meta: options.meta,
              fileId: fileData._id
            }
          }
        );
      }
    }
  }

  /**
   * generate mp4 video & thumbnail
   * @param fileId
   * @param options
   */
  public async queueProcessAudio(
    fileId: string | ObjectId,
    options?: {
      meta?: Record<string, any>;
      publishChannel?: string;
    }
  ) {
    // add queue and convert file to mp4 and generate thumbnail
    const file = await this.FileModel.findOne({ _id: fileId });
    if (!file || file.status === 'processing') {
      return false;
    }
    await this.queueEventService.publish(
      AUDIO_QUEUE_CHANNEL,
      {
        eventName: 'processAudio',
        data: {
          file: FileDto.fromModel(file),
          options
        }
      }
    );
    return true;
  }

  private async _processAudio({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== 'processAudio') {
      return;
    }
    const fileData = event.data.file as FileDto;
    if (fileData.mimeType.includes('mp3')) return;
    const options = event.data.options || {};
    const { publicDir } = getConfig('file');
    let audioPath = '';
    let { metadata = {} } = fileData;
    if (existsSync(fileData.absolutePath)) {
      audioPath = fileData.absolutePath;
    } else if (existsSync(join(publicDir, fileData.path))) {
      audioPath = join(publicDir, fileData.path);
    }
    try {
      if (!audioPath) {
        // eslint-disable-next-line no-throw-literal
        throw new Error(`File ${audioPath} cannot be found!`);
      }
      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'processing'
          }
        }
      );

      const meta = await this.videoService.getMetaData(audioPath);
      // convert to mp3 if it is not support html5
      const isSupportHtml5 = await this.audioFileService.isSupportHtml5(audioPath, meta);
      let deleteOriginalFile = false;
      let respAudio = {
        toPath: audioPath,
        fileName: getFileName(audioPath, false)
      };
      if (!isSupportHtml5) {
        deleteOriginalFile = true;
        respAudio = await this.audioFileService.convert2Mp3(audioPath);
      }
      // // videos will be saved in the same path of original, since we set policy from multer
      const mainFileKey = `${dirname(fileData.path)}/${basename(respAudio.toPath)}`;
      const uploaded = await this.storageService.writeFile({
        // TODO - check me
        fromFile: respAudio.toPath,
        key: mainFileKey,
        acl: fileData.acl as ObjectCannedACL,
        contentType: 'audio/mp3',
        rename: true
      });
      metadata = {
        ...metadata,
        ...(uploaded.metadata || {})
      };

      if (uploaded.engine !== 'diskStorage') deleteOriginalFile = true;
      // remove old file
      if (deleteOriginalFile && existsSync(audioPath)) unlinkSync(audioPath);

      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'finished',
            absolutePath: uploaded.absolutePath,
            path: uploaded.path,
            duration: parseInt(meta?.format?.duration, 10) || null,
            mimeType: 'audio/mp3',
            name: fileData.name.replace(`.${fileData.mimeType.split('audio/')[1]}`, '.mp3'),
            metadata,
            server: uploaded.engine
          }
        }
      );
    } catch (e) {
      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'error',
            error: e?.stack || e
          }
        }
      );
      throw new HttpException(e, 500);
    } finally {
      // TODO - fire event to subscriber
      if (options.publishChannel) {
        await this.queueEventService.publish(
          options.publishChannel,
          {
            eventName: FILE_EVENT.AUDIO_PROCESSED,
            data: {
              meta: options.meta,
              fileId: fileData._id
            }
          }
        );
      }
    }
  }

  /**
   * process to create photo thumbnails
   * @param fileId file item
   * @param options
   */
  public async queueProcessPhoto(
    fileId: string | ObjectId,
    user: UserDto,
    options?: {
      count?: number,
      meta?: Record<string, any>;
      publishChannel?: string;
      thumbnailSize: {
        width: number;
        height: number;
      };
    }
  ) {
    // add queue and convert file to mp4 and generate thumbnail
    const file = await this.FileModel.findOne({ _id: fileId });
    if (!file || file.status === 'processing') {
      return false;
    }
    await this.queueEventService.publish(
      PHOTO_QUEUE_CHANNEL,
      {
        eventName: 'processPhoto',
        data: {
          file: FileDto.fromModel(file),
          user,
          options
        }
      }
    );
    return true;
  }

  private async _processPhoto({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== 'processPhoto') {
      return;
    }
    const fileData = event.data.file as FileDto;
    const { metadata = {} } = fileData;
    const options = event.data.options || {};
    const { publicDir } = getConfig('file');
    let photoPath = join(publicDir, fileData.path);

    if (existsSync(fileData.absolutePath)) {
      photoPath = fileData.absolutePath;
    } else if (existsSync(join(publicDir, fileData.path))) {
      photoPath = join(publicDir, fileData.path);
    }

    try {
      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'processing'
          }
        }
      );
      const meta = await this.imageService.getMetaData(photoPath);
      const thumbBuffer = await this.imageService.createThumbnail(
        photoPath,
        options.thumbnailSize || {
          width: 250,
          height: null
        }
      ) as Buffer;

      // get and update thumbnail size
      const thumbnailMeta = await this.imageService.getMetaData(thumbBuffer);
      // create a thumbnail
      const thumbName = `thumb-${new Date().getTime()}.webp`;
      // from main key, ignore protected folder if any, set thumbnail as public?
      const thumbnailKey = `/photos/${fileData._id}/thumbnails/${thumbName}`;
      const uploadedThumbnail = await this.storageService.writeFile({
        body: thumbBuffer,
        acl: 'public-read',
        key: thumbnailKey,
        rename: true,
        contentType: 'image/webp',
        deleteOriginalFile: true
      });

      // upload original file
      // TODO - check and support max size? eg 2k max
      const buffer = await this.imageService.replaceWithoutExif(photoPath, fileData.mimeType);
      // photos will be saved in the same path of original, since we set policy from multer
      const mainFileKey = fileData.path;
      const uploaded = await this.storageService.writeFile({
        body: buffer,
        acl: fileData.acl as ObjectCannedACL || 'public-read',
        key: mainFileKey,
        rename: true,
        contentType: 'image/webp',
        deleteOriginalFile: true
      });

      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'finished',
            width: meta.width,
            height: meta.height,
            metadata: {
              ...metadata,
              ...(uploaded.metadata || {})
            },
            server: uploaded.engine,
            absolutePath: uploaded.absolutePath,
            path: uploaded.path,
            thumbnails: [
              {
                path: uploadedThumbnail.path,
                absolutePath: uploadedThumbnail.absolutePath,
                width: thumbnailMeta.width,
                height: thumbnailMeta.height
              }
            ]
          }
        }
      );
      await this.createPhotoVaultFile({ ...fileData } as any, event.data.user);
    } catch (e) {
      // existsSync(fileData.absolutePath) && unlinkSync(fileData.absolutePath);
      await this.FileModel.updateOne(
        { _id: fileData._id },
        {
          $set: {
            status: 'error',
            error: e?.stack || e
          }
        }
      );
      throw new HttpException(e, 500);
    } finally {
      // TODO - fire event to subscriber
      if (options.publishChannel) {
        await this.queueEventService.publish(
          options.publishChannel,
          {
            eventName: FILE_EVENT.PHOTO_PROCESSED,
            data: {
              meta: options.meta,
              fileId: fileData._id
            }
          }
        );
      }
    }
  }

  public async getBufferFromUrl(url: string) {
    try {
      const resp = await fetch(url) as any;
      const buffer = await resp.buffer();
      return buffer;
    } catch {
      return null;
    }
  }

  /**
   * just generate key for
   */
  private generateJwt(fileId: string | ObjectId) {
    // 3h
    const expiresIn = 60 * 60 * 3;
    return jwt.sign(
      {
        fileId
      },
      process.env.TOKEN_SECRET,
      {
        expiresIn
      }
    );
  }

  /**
   * generate download file url with expired time check
   * @param fileId
   * @param param1
   */
  public async generateDownloadLink(fileId: string | ObjectId) {
    const newUrl = new URL('files/download', getConfig('app').baseUrl);
    newUrl.searchParams.append('key', this.generateJwt(fileId));
    return newUrl.href;
  }

  public async getStreamToDownload(key: string) {
    try {
      const decoded = jwt.verify(key, process.env.TOKEN_SECRET);
      const file = await this.FileModel.findById(decoded.fileId);
      if (!file) throw new EntityNotFoundException();
      let filePath;
      const { publicDir } = getConfig('file');
      if (existsSync(file.absolutePath)) {
        filePath = file.absolutePath;
      } else if (existsSync(join(publicDir, file.path))) {
        filePath = join(publicDir, file.path);
      } else {
        throw new EntityNotFoundException();
      }

      return {
        file,
        stream: createReadStream(filePath)
      };
    } catch (e) {
      throw new EntityNotFoundException();
    }
  }

  // TODO - check and rename me
  public async getFileStatus(fileId: string) {
    const file = await this.FileModel.findById(fileId);
    const dto = FileDto.fromModel(file);
    const fileUrl = await dto.getUrl(true);
    return {
      ...dto.toResponse(),
      thumbnails: await dto.getThumbnails(),
      url: fileUrl
    };
  }

  public async createPhotoVaultFile(fileData: FileDto, user: UserDto) {
    try {
      if (!user?._id) return;
      const {
        absolutePath, name
      } = fileData;
      const { metadata } = fileData;
      const { publicDir } = getConfig('file');
      let photoPath = absolutePath;

      const imageHash = await this.getFileHash(photoPath);
      if (fileData.type === 'vault-photo') {
        await this.publicEventVault(
          FileDto.fromModel({
            ...fileData,
            hash: imageHash
          }),
          user
        );
        return;
      }

      if (existsSync(absolutePath)) {
        photoPath = absolutePath;
      } else if (existsSync(join(publicDir, fileData.path))) {
        photoPath = join(publicDir, fileData.path);
      }

      const meta = await this.imageService.getMetaData(absolutePath);
      const thumbBuffer = await this.imageService.createThumbnail(
        photoPath,
        {
          width: 500,
          height: 500
        }
      ) as Buffer;

      const vaultName = `${new Date().getTime()}-vault-photo${user.username}${StringHelper.getExt(name) || '.webp'}`;
      // create a thumbnail
      const thumbnailMeta = await this.imageService.getMetaData(thumbBuffer);
      const thumbName = `${new Date().getTime()}-thumb-vault-${user.username}${StringHelper.getExt(name) || '.webp'}`;
      const thumbnailKey = `/photos/${fileData._id}/thumbnails/${thumbName}`;
      const uploadedThumbnail = await this.storageService.writeFile({
        body: thumbBuffer,
        acl: 'public-read',
        key: thumbnailKey,
        rename: true,
        contentType: 'image/webp',
        deleteOriginalFile: true
      });

      // original file
      const buffer = readFileSync(photoPath);
      const mainFileName = `${new Date().getTime()}-vault-${user.username}${StringHelper.getExt(name) || '.webp'}`;
      const mainFileKey = `/vaults/${fileData._id}/protected/${mainFileName}`;

      // upload file to s3
      const uploaded = await this.storageService.writeFile({
        body: buffer,
        acl: S3ObjectCannelACL.AuthenticatedRead,
        key: mainFileKey,
        rename: true,
        contentType: 'image/webp',
        deleteOriginalFile: true
      });
      // eslint-disable-next-line no-param-reassign
      delete fileData._id;
      const newFile = await this.FileModel.create(
        {
          ...fileData,
          name: vaultName,
          status: 'finished',
          metadata,
          width: meta.width,
          height: meta.height,
          server: uploaded.engine,
          absolutePath: uploaded.absolutePath,
          path: uploaded.path,
          hash: imageHash,
          thumbnails: [
            {
              path: uploadedThumbnail.path,
              absolutePath: uploadedThumbnail.absolutePath,
              width: thumbnailMeta.width,
              height: thumbnailMeta.height
            }
          ]
        }
      );
      await this.publicEventVault(FileDto.fromModel(newFile), user);
    } catch (error) {
      throw new Error(error);
    }
  }

  public async createVideoVaultFile(fileData: FileDto, user: UserDto) {
    if (!user?._id) return;
    const {
      metadata
    } = fileData;
    // get thumb of the file, then convert to mp4
    const { publicDir, videoDir } = getConfig('file');
    let videoPath = fileData.absolutePath;
    if (existsSync(fileData.absolutePath)) {
      videoPath = fileData.absolutePath;
    } else if (existsSync(join(publicDir, fileData.path))) {
      videoPath = join(publicDir, fileData.path);
    }
    const videoHash = await this.getFileHash(videoPath);
    if (fileData.type === 'vault-video') {
      await this.publicEventVault(
        FileDto.fromModel({
          ...fileData,
          hash: videoHash
        }),
        user
      );
      return;
    }

    const { streams } = await this.videoService.getMetaData(videoPath);
    const videoMeta = streams.find((s) => s.codec_type === 'video');
    const vaultName = `${new Date().getTime()}-vault-video${StringHelper.getExt(fileData.name) || '.mp4'}`;
    const buffer = readFileSync(videoPath);
    const respThumb = await this.videoService.createThumbs(videoPath, {
      toFolder: videoDir,
      count: 1
    });
    const thumbnails: any = [];
    if (respThumb.length) {
      // eslint-disable-next-line no-restricted-syntax
      for (const name of respThumb) {
        if (existsSync(join(videoDir, name))) {
          const thumbBuffer = readFileSync(join(videoDir, name));
          // get and update thumbnail size
          const thumbnailMeta = await this.imageService.getMetaData(thumbBuffer);
          // create a thumbnail
          const thumbName = `thumb-vault-${new Date().getTime()}.webp`;
          // from main key, ignore protected folder if any, set thumbnail as public?
          const thumbnailKey = `/videos/${fileData._id}/thumbnails/${thumbName}`;
          const uploadedThumbnail = await this.storageService.writeFile({
            body: thumbBuffer,
            acl: 'public-read',
            key: thumbnailKey,
            rename: true,
            contentType: 'image/webp',
            deleteOriginalFile: true
          });
          thumbnails.push({
            path: uploadedThumbnail.path,
            absolutePath: uploadedThumbnail.absolutePath,
            width: thumbnailMeta.width,
            height: thumbnailMeta.height
          });
          unlinkSync(join(videoDir, name));
        }
      }
    }

    const mainFileKey = `/vaults/${fileData._id}/protected/${vaultName}`;
    // upload file to s3
    const uploaded = await this.storageService.writeFile({
      body: buffer,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      key: mainFileKey,
      rename: true,
      contentType: 'video/mp4',
      deleteOriginalFile: true
    });

    delete fileData._id;
    const newFile = await this.FileModel.create({
      ...fileData,
      name: vaultName,
      status: 'finished',
      thumbnails,
      width: videoMeta.width,
      height: videoMeta.height,
      server: uploaded.engine,
      absolutePath: uploaded.absolutePath,
      path: uploaded.path,
      metadata,
      isVault: true,
      hash: videoHash
    });
    await this.publicEventVault(
      FileDto.fromModel(newFile),
      user
    );
  }

  public async createFileFromVault(file: FileDto, user: UserDto, fileDir: string, type = 'vault') {
    try {
      const {
        isVault, absolutePath, mimeType, name, server, path
      } = file;
      if (!isVault) return file;
      const { publicDir, imageDir, videoDir } = getConfig('file');

      const fileName = `${new Date().getTime()}_${type}_${user.username}${StringHelper.getExt(name)}`;
      // const thumbName = `${new Date().getTime()}_thumb_${user.username}${StringHelper.getExt(name)}`;
      const buffer = server === Storage.S3 ? this.getBufferFromUrl(path) : readFileSync(absolutePath);
      let thumbBuffer = null;
      let thumbnails = [];
      // create thumbnails
      if (mimeType.includes('image')) {
        thumbBuffer = await this.imageService.createThumbnail(
          absolutePath,
          {
            width: 50,
            height: 50
          }
        ) as Buffer;
        const thumbnailMeta = await this.imageService.getMetaData(thumbBuffer);
        const thumbName = `${new Date().getTime()}-thumb-vault${user.username}${StringHelper.getExt(name) || '.jpg'}`;
        const thumbnailKey = `/photos/${file._id}/thumbnails/${thumbName}`;
        const uploadedThumbnail = await this.storageService.writeFile({
          body: thumbBuffer,
          acl: 'public-read',
          key: thumbnailKey,
          rename: true,
          contentType: 'image/webp',
          deleteOriginalFile: true
        });
        thumbnails = [{
          path: uploadedThumbnail.path,
          absolutePath: uploadedThumbnail.absolutePath,
          width: thumbnailMeta.width,
          height: thumbnailMeta.height
        }];
      }
      if (mimeType.includes('video')) {
        const respThumb = await this.videoService.createThumbs(absolutePath, {
          toFolder: imageDir,
          count: 1
        });
        for (const name of respThumb) {
          const thumbBuffer = readFileSync(join(videoDir, name));
          // get and update thumbnail size
          const thumbnailMeta = await this.imageService.getMetaData(thumbBuffer);
          // create a thumbnail
          const thumbName = `thumb-${new Date().getTime()}.webp`;
          // from main key, ignore protected folder if any, set thumbnail as public?
          const thumbnailKey = `/videos/${file._id}/thumbnails/${thumbName}`;
          const uploadedThumbnail = await this.storageService.writeFile({
            body: thumbBuffer,
            acl: 'public-read',
            key: thumbnailKey,
            rename: true,
            contentType: 'image/webp',
            deleteOriginalFile: true
          });
          thumbnails.push({
            path: uploadedThumbnail.path,
            absolutePath: uploadedThumbnail.absolutePath,
            width: thumbnailMeta.width,
            height: thumbnailMeta.height
          });
        }
      }
      // const newAbsolutePath = join(fileDir, fileName);
      // const newPath = newAbsolutePath.replace(publicDir, '');
      // writeFileSync(newAbsolutePath, buffer as any);
      const baseDir = mimeType.includes('image') ? 'photos' : 'videos';
      const mainFileKey = `/${baseDir}/${file._id}/protected/${fileName}`;
      const uploaded = await this.storageService.writeFile({
        body: buffer,
        acl: S3ObjectCannelACL.AuthenticatedRead,
        key: mainFileKey,
        rename: true,
        contentType: 'image/webp',
        deleteOriginalFile: true
      });
      // eslint-disable-next-line no-param-reassign
      delete file._id;
      const data = await this.FileModel.create({
        ...file,
        name: fileName,
        status: 'finished',
        width: file.width,
        height: file.height,
        server: uploaded.engine,
        absolutePath: uploaded.absolutePath,
        path: uploaded.path,
        metadata: file.metadata,
        isVault: false
      });
      return data;
    } catch (e) {
      return file;
    }
  }

  private async getFileHash(filePath) {
    const fileReadStream = createReadStream(filePath);
    const hashFn = createHash('sha256');

    return new Promise((resolve, reject) => {
      fileReadStream.on('data', (chunk) => {
        hashFn.update(chunk);
      });

      fileReadStream.on('end', () => {
        resolve(hashFn.digest('base64'));
      });

      fileReadStream.on('error', (err) => {
        reject(err);
      });
    });
  }

  public async publicEventVault(file: FileDto, user: UserDto) {
    await this.queueEventService.publish(FILE_TO_VAULT_CHANNEL, {
      eventName: EVENT.CREATED,
      data: {
        user,
        file
      }
    });
  }
}
