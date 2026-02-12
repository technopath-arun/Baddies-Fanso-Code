import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { FileDto } from 'src/modules/file';
import { PerformerDto } from 'src/modules/performer/dtos';

export class VideoDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.fileId)
  fileId: ObjectId;

  @Expose()
  type: string;

  @Expose()
  title: string;

  @Expose()
  slug: string;

  @Expose()
  description: string;

  @Expose()
  status: string;

  @Expose()
  tags: string[];

  @Expose()
  processing: boolean;

  @Expose()
  @Transform(({ obj }) => obj.thumbnailId)
  thumbnailId: ObjectId;

  @Expose()
  thumbnail: any;

  @Expose()
  isSale: boolean;

  @Expose()
  price: number;

  @Expose()
  @Transform(({ obj }) => obj.teaserId)
  teaserId: ObjectId;

  @Expose()
  teaser: any;

  @Expose()
  teaserProcessing: boolean;

  @Expose()
  video: Record<string, any>;

  @Expose()
  performer: any;

  @Expose()
  @Transform(({ obj }) => obj.stats)
  stats: {
    views: number;
    likes: number;
    comments: number;
    bookmarks: number;
  };

  @Expose()
  @Transform(({ obj }) => obj.participantIds)
  participantIds: string[];

  @Expose()
  participants: any[];

  @Expose()
  isSubscribed: boolean;

  @Expose()
  isBought: boolean;

  @Expose()
  isLiked: boolean;

  @Expose()
  isBookmarked: boolean;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;
    return plainToInstance(VideoDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformer(performer: PerformerDto) {
    if (!performer) this.performer = null;
    else this.performer = performer.toPublicResponse();
  }

  async setVideo(file: FileDto, options?: { params?: Record<string, any>; canView?: boolean; }) {
    if (!file) this.video = null;
    else {
      const {
        canView = false
      } = options || {};
      this.video = await file.toPublicResponse({
        canView,
        showThumbnails: true
      });
    }
  }

  async setTeaser(file: FileDto, options?: { params?: Record<string, any>; canView?: boolean; }) {
    if (!file) this.teaser = null;
    else {
      const {
        canView = false
      } = options || {};
      this.teaser = await file.toPublicResponse({
        canView,
        showThumbnails: true
      });
    }
  }

  async setThumbnail(file: FileDto) {
    if (!file) this.thumbnail = null;
    else this.thumbnail = await file.toPublicResponse();
  }

  setParticipants(performers: PerformerDto[]) {
    if (!performers?.length) this.participants = [];
    else this.participants = performers.map((p) => p.toPublicResponse());
  }

  setIsBought(isBought: boolean) {
    this.isBought = isBought;
  }

  setIsSubscribed(isSubscribed: boolean) {
    this.isSubscribed = isSubscribed;
  }
}
