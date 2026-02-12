/* eslint-disable new-cap */
import {
  Injectable, Inject, forwardRef, HttpException
} from '@nestjs/common';
import { Model } from 'mongoose';
import {
  QueueMessageService, QueueEvent, EntityNotFoundException, ForbiddenException, getConfig
} from 'src/kernel';
import { FileDto } from 'src/modules/file';
import { FileService, FILE_EVENT } from 'src/modules/file/services';
import { merge } from 'lodash';
import { PerformerService } from 'src/modules/performer/services';
import { EVENT } from 'src/kernel/constants';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { REF_TYPE } from 'src/modules/file/constants';
import { TokenTransactionService } from 'src/modules/token-transaction/services';
import { UserDto } from 'src/modules/user/dtos';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import image from 'src/config/image';
import { PHOTO_STATUS } from '../constants';
import { PhotoDto } from '../dtos';
import { PhotoCreatePayload, PhotoUpdatePayload } from '../payloads';
import { GalleryService } from './gallery.service';
import { Photo } from '../schemas';

export const PERFORMER_PHOTO_CHANNEL = 'PERFORMER_PHOTO_CHANNEL';
const PHOTO_CONVERT_CHANNEL = 'PHOTO_CONVERT_CHANNEL';

const FILE_PROCESSED_TOPIC = 'FILE_PROCESSED';

@Injectable()
export class PhotoService {
  constructor(
    @InjectModel(Photo.name) private readonly PhotoModel: Model<Photo>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => GalleryService))
    private readonly galleryService: GalleryService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    @Inject(forwardRef(() => TokenTransactionService))
    private readonly tokenTransactionService: TokenTransactionService,
    private readonly queueEventService: QueueMessageService,
    private readonly fileService: FileService

  ) {
    this.queueEventService.subscribe(
      PHOTO_CONVERT_CHANNEL,
      FILE_PROCESSED_TOPIC,
      this.handleFileProcessed.bind(this)
    );
  }

  public async findById(id: string | ObjectId) {
    const model = this.PhotoModel.findById(id);
    return PhotoDto.fromModel(model);
  }

  public async handleFileProcessed({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== FILE_EVENT.PHOTO_PROCESSED) return;

    const { photoId } = event.data.meta;
    const [photo, file] = await Promise.all([
      this.PhotoModel.findById(photoId),
      this.fileService.findById(event.data.fileId)
    ]);
    if (!photo) {
      // TODO - delete file?
      await this.fileService.remove(event.data.fileId);
      return;
    }
    photo.processing = false;
    if (file.status === 'error') {
      photo.status = PHOTO_STATUS.FILE_ERROR;
    }
    await photo.save();
    // add default cover photo to gallery
    if (file.status === 'error' || !photo.galleryId) return;
    await this.galleryService.updatePhotoStats(photo.galleryId, 1);
    // update cover field in the photo list
    const photoCover = await this.PhotoModel.findOne({
      galleryId: photo.galleryId,
      isGalleryCover: true
    });
    if (photoCover) return;
    await this.galleryService.updateCover(photo.galleryId, photo._id);
    await this.PhotoModel.updateOne(
      { _id: photo._id },
      {
        isGalleryCover: true
      }
    );
  }

  // admin create only
  public async upload(file: FileDto, payload: PhotoCreatePayload, creator?: UserDto): Promise<PhotoDto> {
    if (!file) throw new HttpException('File is valid!', 400);
    if (!file.isImage()) {
      await this.fileService.removeIfNotHaveRef(file._id);
      throw new HttpException('Invalid image!', 400);
    }

    // process to create thumbnails
    // eslint-disable-next-line new-cap
    const photo = new this.PhotoModel(payload);
    if (!photo.title) photo.title = file.name;
    photo.fileId = file._id;
    photo.createdAt = new Date();
    photo.updatedAt = new Date();
    if (creator) {
      if (!photo.performerId) {
        photo.performerId = creator._id;
      }
    }
    photo.processing = true;
    await photo.save();
    const performer = await this.performerService.findById(photo.performerId);
    await Promise.all([
      this.fileService.addRef(file._id, {
        itemType: REF_TYPE.PHOTO,
        itemId: photo._id
      }),
      this.fileService.queueProcessPhoto(file._id, performer as any, {
        meta: {
          photoId: photo._id
        },
        publishChannel: PHOTO_CONVERT_CHANNEL,
        thumbnailSize: getConfig('image').blurThumbnail
      }),
      this.galleryService.increaseTotalPhotoItems(photo.galleryId, 1)
    ]);

    const dto = PhotoDto.fromModel(photo);
    await this.queueEventService.publish(
      PERFORMER_PHOTO_CHANNEL,
      {
        eventName: EVENT.CREATED,
        data: dto
      }
    );

    return dto;
  }

  public async createByFileIds(payload: PhotoCreatePayload, user: UserDto): Promise<any> {
    const { fileIds, galleryId } = payload;
    if (!fileIds?.length) throw new HttpException('Missing files!', 422);
    const gallery = await this.galleryService.findById(galleryId);
    if (!gallery) throw new EntityNotFoundException();
    const files = await this.fileService.findByIds(fileIds);

    const data = {
      galleryId,
      performerId: user._id,
      createdAt: new Date(),
      updatedAt: new Date(),
      processing: false,
      status: 'active',
      createdBy: user._id,
      updatedBy: user._id
    } as any;

    await files.reduce(async (lp, file) => {
      await lp;
      let fileId = file._id;
      if (file.isVault) {
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').photoProtectedDir, 'performer-photo');
        fileId = newFile._id;
      }
      const photo = await this.PhotoModel.create({
        ...data,
        fileId,
        title: file?.name || `${new Date().getTime()}-photo`
      });
      await this.fileService.addRef(file._id, {
        itemType: REF_TYPE.PHOTO,
        itemId: photo._id
      });
      await this.queueEventService.publish(
        PERFORMER_PHOTO_CHANNEL,
        {
          eventName: EVENT.CREATED,
          data: PhotoDto.fromModel(image)
        }
      );
    }, Promise.resolve());

    // update gallery stats
    const photos = await this.PhotoModel.find({ galleryId });
    await this.galleryService.updateNumberItems(galleryId, photos.length);

    // set cover photo to gallery
    const photoCover = photos.find((p) => p.isGalleryCover);
    if (photos.length && !photoCover) {
      const defaultCover = photos[0];
      if (defaultCover) {
        await Promise.all([
          this.galleryService.updateCover(galleryId, defaultCover._id),
          this.PhotoModel.updateOne({ _id: defaultCover._id }, { isGalleryCover: true })
        ]);
      }
    }

    return {
      numberOfPhotosCreated: files.length,
      galleryId
    };
  }

  public async updateInfo(id: string, payload: PhotoUpdatePayload, updater?: UserDto): Promise<PhotoDto> {
    const photo = await this.PhotoModel.findById(id);
    if (!photo) {
      throw new EntityNotFoundException();
    }

    const oldStatus = photo.status;

    merge(photo, payload);
    if (photo.status !== PHOTO_STATUS.FILE_ERROR && payload.status !== PHOTO_STATUS.FILE_ERROR) {
      photo.status = payload.status;
    }
    photo.updatedAt = new Date();
    await photo.save();
    const dto = PhotoDto.fromModel(photo);
    await this.queueEventService.publish(
      PERFORMER_PHOTO_CHANNEL,
      {
        eventName: EVENT.UPDATED,
        data: {
          ...dto,
          oldStatus
        }
      }
    );

    return dto;
  }

  public async setCoverGallery(id: string, updater: UserDto): Promise<PhotoDto> {
    const photo = await this.PhotoModel.findById(id);
    if (!photo) {
      throw new EntityNotFoundException();
    }
    if (updater.roles && !updater.roles.includes('admin') && `${updater._id}` !== `${photo.performerId}`) {
      throw new ForbiddenException();
    }
    await this.PhotoModel.updateMany({
      galleryId: photo.galleryId
    }, {
      isGalleryCover: false
    });
    photo.isGalleryCover = true;
    await photo.save();
    photo.galleryId && await this.galleryService.updateCover(photo.galleryId, photo._id);
    return PhotoDto.fromModel(photo);
  }

  public async details(id: string, user: UserDto): Promise<PhotoDto> {
    const photo = await this.PhotoModel.findOne({ _id: id });
    if (!photo) {
      throw new EntityNotFoundException();
    }

    const dto = PhotoDto.fromModel(photo);
    const [performer, gallery, file, isSubscribed] = await Promise.all([
      photo.performerId ? this.performerService.findById(photo.performerId) : null,
      photo.galleryId ? this.galleryService.findById(photo.galleryId) : null,
      photo.fileId ? this.fileService.findById(photo.fileId) : null,
      user ? this.subscriptionService.checkSubscribed(photo.performerId, user._id) : false
    ]);
    dto.setPerformer(performer);
    dto.setGallery(gallery);
    const isBought = user && gallery ? await this.tokenTransactionService.checkBought(gallery, user) : false;
    const canView = isBought || (!gallery.isSale && isSubscribed) || (`${user?._id}` === `${gallery?.performerId}`) || (user && user.roles && user.roles.includes('admin'));
    if (file) {
      dto.photo = {
        url: await file.getUrl(canView),
        thumbnails: await file.getThumbnails(),
        width: file.width,
        height: file.height
      };
    }

    return dto;
  }

  public async delete(id: string | ObjectId) {
    const photo = await this.PhotoModel.findById(id);
    if (!photo) {
      throw new EntityNotFoundException();
    }

    const dto = PhotoDto.fromModel(photo);
    await this.PhotoModel.deleteOne({ _id: photo._id });
    // TODO - should check ref and remove
    await this.fileService.removeRefItem(photo.fileId, {
      itemId: photo._id,
      itemType: REF_TYPE.PHOTO
    });
    await this.fileService.removeIfNotHaveRef(photo.fileId);
    photo.galleryId && await this.galleryService.increaseTotalPhotoItems(photo.galleryId, -1);
    await this.queueEventService.publish(
      PERFORMER_PHOTO_CHANNEL,
      {
        eventName: EVENT.DELETED,
        data: dto
      }
    );

    return true;
  }

  public async deleteByGallery(galleryId: string | ObjectId) {
    const photos = await this.PhotoModel.find({ galleryId });
    if (photos && photos.length > 0) {
      await photos.reduce(async (lp, photo) => {
        await lp;
        await this.PhotoModel.deleteOne({ _id: photo._id });
        await this.queueEventService.publish(
          PERFORMER_PHOTO_CHANNEL,
          {
            eventName: EVENT.DELETED,
            data: PhotoDto.fromModel(photo)
          }
        );
        // TODO - should check ref and remove
        await this.fileService.removeRefItem(photo.fileId, {
          itemId: photo._id,
          itemType: REF_TYPE.PHOTO
        });
        await this.fileService.removeIfNotHaveRef(photo.fileId);
        return Promise.resolve();
      }, Promise.resolve());
    }
    return true;
  }

  public async totalPhotos(): Promise<number> {
    return this.PhotoModel.estimatedDocumentCount();
  }
}
