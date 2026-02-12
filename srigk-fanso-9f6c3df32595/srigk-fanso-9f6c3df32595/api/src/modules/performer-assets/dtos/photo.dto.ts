import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';
import { FileDto } from 'src/modules/file';
import { GalleryDto } from './gallery.dto';

export class PhotoDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.galleryId)
  galleryId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.fileId)
  fileId: ObjectId;

  @Expose()
  photo: Record<string, any>;

  @Expose()
  type: string;

  @Expose()
  title: string;

  @Expose()
  description: string;

  @Expose()
  status: string;

  @Expose()
  processing: boolean;

  @Expose()
  price: number;

  @Expose()
  performer: Partial<PerformerDto>;

  @Expose()
  gallery: Partial<GalleryDto>;

  @Expose()
  isGalleryCover: boolean;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(PhotoDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformer(performer: PerformerDto) {
    if (!performer) this.performer = null;
    else this.performer = performer.toPublicResponse();
  }

  setGallery(gallery: GalleryDto) {
    this.gallery = gallery;
  }

  async setPhoto(file: FileDto, options?: { canView?: boolean; }) {
    if (!file) this.photo = null;
    else {
      const {
        canView = false
      } = options || {};
      this.photo = await file.toPublicResponse({
        canView,
        showThumbnails: true
      });
    }
  }
}
