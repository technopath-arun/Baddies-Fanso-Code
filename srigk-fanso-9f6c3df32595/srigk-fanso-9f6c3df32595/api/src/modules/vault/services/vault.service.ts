/* eslint-disable no-param-reassign */
import {
  ForbiddenException,
  Inject,
  Injectable,
  forwardRef
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { Model } from 'mongoose';
import {
  EntityNotFoundException,
  PageableData,
  QueueMessageService,
  getConfig
} from 'src/kernel';
import { isObjectId } from 'src/kernel/helpers/string.helper';
import { InvalidFeedTypeException } from 'src/modules/feed/exceptions';
import { FileDto } from 'src/modules/file';
import { FileService } from 'src/modules/file/services';
import { UserDto } from 'src/modules/user/dtos';
import { REF_TYPE } from 'src/modules/file/constants';
import { VaultDto } from '../dtos/vault.dto';
import { VaultSearchRequestPayload } from '../payloads';
import { Vault, VaultDocument } from '../schemas';

@Injectable()
export class VaultService {
  constructor(
    @InjectModel(Vault.name) private readonly VaultModel: Model<VaultDocument>,
    @Inject(forwardRef(() => FileService))
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService
  ) { }

  public async findById(id: string | ObjectId): Promise<VaultDto> {
    const vault = await this.VaultModel.findById(id);
    return vault ? VaultDto.fromModel(vault) : null;
  }

  public async findByIds(ids: string[] | ObjectId[]): Promise<VaultDto[]> {
    const vaults = await this.VaultModel.find({
      _id: { $in: ids }
    });
    return vaults.map((i) => VaultDto.fromModel(i));
  }

  public async search(
    req: VaultSearchRequestPayload,
    user: UserDto
  ): Promise<PageableData<VaultDto>> {
    const query = {
      fromSourceId: user._id
    } as any;

    if (req.type) {
      query.type = req.type;
    }

    const sort = {
      createdAt: -1
    } as any;
    const [data, total] = await Promise.all([
      this.VaultModel.find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.VaultModel.countDocuments(query)
    ]);

    const result = data.map((d) => VaultDto.fromModel(d));
    const fileIds = data.map((d) => d.fileId);

    const files = await (fileIds.length
      ? this.fileService.findByIds(fileIds as any)
      : Promise.resolve([]));

    await Promise.all(result.map(async (v) => {
      const file = files.find((f) => f._id.toString() === v.fileId.toString());
      if (file) {
        const thumbnails = await file.getThumbnails();
        const fileUrl = await file.getUrl(true);
        Object.assign(v, {
          name: file.name,
          size: file.size || 0,
          thumbnails,
          fileUrl
        });
      }
    }));

    return {
      data: result,
      total
    };
  }

  public async delete(id: string, user: UserDto) {
    if (!isObjectId(id)) throw new EntityNotFoundException();
    const vault = await this.VaultModel.findById(id);
    if (!vault) throw new EntityNotFoundException();
    if (`${vault.fromSourceId}` !== `${user._id}`) throw new ForbiddenException();
    await this.VaultModel.deleteOne({ _id: id });
    if (vault.fileId) {
      await this.fileService.removeRefItem(vault.fileId as any, {
        itemType: REF_TYPE.VAULT,
        itemId: vault._id
      });
      await this.fileService.removeIfNotHaveRef(vault.fileId as any);
    }
    vault.fileId && (await this.fileService.removeIfNotHaveRef(vault.fileId as any));
    return { deleted: true };
  }

  public async findOne(id: string, user: UserDto) {
    if (!isObjectId(id)) throw new EntityNotFoundException();
    const data = await this.VaultModel.findById(id);
    if (!data) throw new EntityNotFoundException();
    if (`${data.fromSourceId}` !== `${user._id}`) throw new ForbiddenException();
    const vault = VaultDto.fromModel(data);
    const file = await this.fileService.findById(vault.fileId as any);
    if (file) {
      vault.name = file.name;
      vault.size = file.size || 0;
      vault.thumbnails = await file.getThumbnails();
      vault.fileUrl = await file.getUrl(true);
    }
    return vault;
  }

  public async validatePhoto(photo: FileDto, user: UserDto): Promise<any> {
    if (!photo.isImage()) {
      await this.fileService.remove(photo._id);
      throw new InvalidFeedTypeException('Invalid photo file!');
    }
    await this.fileService.queueProcessPhoto(photo._id, user, {
      thumbnailSize: getConfig('image').blurThumbnail
    });
    return true;
  }

  public async validateVideo(video: FileDto, user: UserDto): Promise<any> {
    if (!video.isVideo()) {
      await this.fileService.remove(video._id);
      throw new InvalidFeedTypeException('Invalid video file!');
    }
    await this.fileService.queueProcessVideo(video._id, user, {
      count: 1
    });
    return true;
  }
}
