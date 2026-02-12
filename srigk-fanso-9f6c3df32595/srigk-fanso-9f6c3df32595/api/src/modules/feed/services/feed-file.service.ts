import {
  Injectable
} from '@nestjs/common';
import {
  getConfig
} from 'src/kernel';
import { FileDto } from 'src/modules/file';
import { FileService } from 'src/modules/file/services';
import { UserDto } from 'src/modules/user/dtos';
import { InvalidFeedTypeException } from '../exceptions';

@Injectable()
export class FeedFileService {
  constructor(
    private readonly fileService: FileService
  ) { }

  public async validatePhoto(photo: FileDto, user: UserDto): Promise<any> {
    if (!photo.isImage()) {
      await this.fileService.remove(photo._id);
      throw new InvalidFeedTypeException('Invalid photo file!');
    }
    await this.fileService.queueProcessPhoto(photo._id, user, {
      count: 1,
      thumbnailSize: getConfig('image').blurThumbnail
    });
    return true;
  }

  public async validateVideo(video: FileDto, user: UserDto): Promise<any> {
    if (!video.isVideo()) {
      await this.fileService.remove(video._id);
      throw new InvalidFeedTypeException('Invalid video file!');
    }

    // TODO - should move to feed service
    await this.fileService.queueProcessVideo(video._id, user, {
      size: '450x?',
      count: 1
    });
    return true;
  }

  public async validateAudio(audio: FileDto): Promise<any> {
    if (!audio.isAudio()) {
      await this.fileService.remove(audio._id);
      throw new InvalidFeedTypeException('Invalid audio file!');
    }

    // TODO - should move to feed service
    await this.fileService.queueProcessAudio(audio._id, {});
    return true;
  }
}
