import { Injectable, HttpException } from '@nestjs/common';
import { Model } from 'mongoose';
import {
  EntityNotFoundException
} from 'src/kernel';
import { FileDto } from 'src/modules/file';
import { UserDto } from 'src/modules/user/dtos';
import { FileService } from 'src/modules/file/services';
import { merge } from 'lodash';
import { REF_TYPE } from 'src/modules/file/constants';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { BANNER_STATUS } from '../constants';
import { BannerDto } from '../dtos';
import { BannerCreatePayload, BannerUpdatePayload } from '../payloads';
import { Banner } from '../schemas';

export const BANNER_CHANNEL = 'BANNER_CHANNEL';

@Injectable()
export class BannerService {
  constructor(
    @InjectModel(Banner.name) private readonly BannerModel: Model<Banner>,
    private readonly fileService: FileService
  ) { }

  public async create(
    file: FileDto,
    payload: BannerCreatePayload,
    creator?: UserDto
  ): Promise<BannerDto> {
    if (!file) throw new HttpException('File is valid!', 400);
    if (!file.isImage()) {
      await this.fileService.removeIfNotHaveRef(file._id);
      throw new HttpException('Invalid image!', 400);
    }

    // process to create thumbnails
    const banner = new this.BannerModel(payload);
    if (!banner.title) banner.title = file.name;

    banner.fileId = file._id;
    banner.createdAt = new Date();
    banner.updatedAt = new Date();
    if (creator) {
      banner.createdBy = creator._id;
      banner.updatedBy = creator._id;
    }
    banner.processing = false;
    await banner.save();
    await Promise.all([
      this.fileService.addRef(file._id, {
        itemType: REF_TYPE.BANNER,
        itemId: banner._id
      })
    ]);

    return BannerDto.fromModel(banner);
  }

  public async update(
    id: string | ObjectId,
    payload: BannerUpdatePayload,
    updater?: UserDto
  ): Promise<BannerDto> {
    const banner = await this.BannerModel.findById(id);
    if (!banner) {
      throw new EntityNotFoundException();
    }

    merge(banner, payload);
    if (
      banner.status !== BANNER_STATUS.FILE_ERROR
      && payload.status !== BANNER_STATUS.FILE_ERROR
    ) {
      banner.status = payload.status;
    }
    updater && banner.set('updatedBy', updater._id);
    banner.updatedAt = new Date();
    await banner.save();
    return BannerDto.fromModel(banner);
  }

  public async details(
    id: string | ObjectId
  ): Promise<BannerDto> {
    const banner = await this.BannerModel.findOne({ _id: id });
    if (!banner) {
      throw new EntityNotFoundException();
    }

    const dto = BannerDto.fromModel(banner);
    const file = banner.fileId ? await this.fileService.findById(banner.fileId) : null;
    await dto.setPhoto(file);

    return dto;
  }

  public async delete(id: string | ObjectId) {
    const banner = await this.BannerModel.findById(id);
    if (!banner) {
      throw new EntityNotFoundException();
    }
    await this.BannerModel.deleteOne({ _id: banner._id });
    // TODO - should check ref and remove
    if (banner.fileId) {
      await this.fileService.removeRefItem(banner.fileId, {
        itemType: REF_TYPE.BANNER,
        itemId: banner._id
      });
      await this.fileService.removeIfNotHaveRef(banner.fileId);
    }
    return true;
  }
}
