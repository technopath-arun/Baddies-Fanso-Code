import { PerformerDto } from 'src/modules/performer/dtos';
import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { FileDto } from 'src/modules/file';
import { PollDto } from './poll.dto';

export class FeedDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  type: string;

  @Expose()
  @Transform(({ obj }) => obj.fromSourceId)
  fromSourceId: ObjectId;

  @Expose()
  fromSource: string;

  @Expose()
  title: string;

  @Expose()
  slug: string;

  @Expose()
  text: string;

  @Expose()
  pollDescription: string;

  @Expose()
  @Transform(({ obj }) => obj.fileIds)
  fileIds: Array<ObjectId>;

  @Expose()
  @Transform(({ obj }) => obj.pollIds)
  pollIds: Array<ObjectId>;

  @Expose()
  pollExpiredAt: Date;

  @Expose()
  totalLike: number;

  @Expose()
  totalComment: number;

  @Expose()
  isLiked: boolean;

  @Expose()
  isSubscribed: boolean;

  @Expose()
  isBought: boolean;

  @Expose()
  performer: Partial<PerformerDto>;

  @Expose()
  files: Array<Record<string, any>>;

  @Expose()
  polls: Array<Partial<PollDto>>;

  @Expose()
  isSale: boolean;

  @Expose()
  price: number;

  @Expose()
  isBookMarked: boolean;

  @Expose()
  @Transform(({ obj }) => obj.teaserId)
  teaserId: ObjectId;

  @Expose()
  teaser: Partial<FileDto | Record<string, any>>;

  @Expose()
  @Transform(({ obj }) => obj.thumbnailId)
  thumbnailId: ObjectId;

  @Expose()
  thumbnail: Partial<FileDto | Record<string, any>>;

  @Expose()
  isPinned: boolean;

  @Expose()
  pinnedAt: Date;

  @Expose()
  status: string;

  @Expose()
  isSchedule: boolean;

  @Expose()
  scheduleAt: Date;

  @Expose()
  streamingScheduled: Date;

  @Expose()
  isFollowed: boolean;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(FeedDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  async setFiles(files: FileDto[], canView = false) {
    if (!files || !files.length) this.files = [];
    else {
      this.files = await files.reduce(async (cb, file) => {
        const results = await cb;
        const data = await file.toPublicResponse({ canView });
        results.push(data);
        return results;
      }, [] as any);
    }
  }

  async setThumbnail(thumbnail: FileDto) {
    if (!thumbnail) this.thumbnail = null;
    else {
      this.thumbnail = await thumbnail.toPublicResponse({ canView: true });
    }
  }

  async setTeaser(teaser: FileDto) {
    if (!teaser) this.teaser = null;
    else {
      this.teaser = await teaser.toPublicResponse({ canView: true });
    }
  }

  setPerformer(performer: PerformerDto) {
    if (!performer) this.performer = null;
    else this.performer = performer.toPublicResponse();
  }
}
