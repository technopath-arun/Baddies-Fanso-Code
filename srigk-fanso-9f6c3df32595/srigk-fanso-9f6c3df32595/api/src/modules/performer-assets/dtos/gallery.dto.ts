import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { FileDto } from 'src/modules/file';
import { PerformerDto } from 'src/modules/performer/dtos';

export class GalleryDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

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
  processing: boolean;

  @Expose()
  @Transform(({ obj }) => obj.coverPhotoId)
  coverPhotoId: ObjectId;

  @Expose()
  price: number;

  @Expose()
  coverPhoto: Record<string, any>;

  @Expose()
  performer: Partial<PerformerDto>;

  @Expose()
  isSale: boolean;

  @Expose()
  isBookMarked: boolean;

  @Expose()
  isSubscribed: boolean;

  @Expose()
  isBought: boolean;

  @Expose()
  numOfItems: number;

  @Expose()
  @Transform(({ obj }) => obj.stats)
  stats: {
    likes: number;
    bookmarks: number;
    comments: number;
    views: number;
  };

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  static fromModel(model) {
    if (!model) return null;

    return plainToInstance(GalleryDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformer(performer: PerformerDto) {
    if (!performer) this.performer = null;
    else this.performer = performer.toPublicResponse();
  }

  setIsBookMarked(isBookMarked: boolean) {
    this.isBookMarked = isBookMarked;
  }

  setIsBought(isBought: boolean) {
    this.isBought = isBought;
  }

  setIsSubscribed(isSubscribed: boolean) {
    this.isSubscribed = isSubscribed;
  }

  async setCoverPhoto(file: FileDto, options?: { params?: Record<string, any>; canView?: boolean; }) {
    if (!file) this.coverPhoto = null;
    else this.coverPhoto = await file.toPublicResponse(options);
  }

  canView() {
    if (!this.isSale) return this.isSubscribed;
    return this.isBought;
  }
}
