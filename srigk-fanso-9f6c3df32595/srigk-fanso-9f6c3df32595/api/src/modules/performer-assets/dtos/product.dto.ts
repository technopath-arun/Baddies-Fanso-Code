import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { FileDto } from 'src/modules/file';
import { PerformerDto } from 'src/modules/performer/dtos';

export class ProductDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.digitalFileId)
  digitalFileId: ObjectId;

  digitalFileUrl: string;

  @Expose()
  @Transform(({ obj }) => obj.imageId)
  imageId: ObjectId;

  @Expose()
  image: string;

  @Expose()
  type: string;

  @Expose()
  name: string;

  @Expose()
  slug: string;

  @Expose()
  description: string;

  @Expose()
  status: string;

  @Expose()
  price: number;

  @Expose()
  stock: number;

  performer: Partial<PerformerDto>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  @Expose()
  isBookMarked: boolean;

  @Expose()
  @Transform(({ obj }) => obj.stats)
  stats: {
    likes: number;
    bookmarks: number;
    comments: number;
    views: number;
  };

  static fromModel(model) {
    if (!model) return null;

    return plainToInstance(ProductDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformer(performer: PerformerDto) {
    if (!performer) this.performer = null;
    else this.performer = performer.toPublicResponse();
  }

  async setDigitalFileUrl(file: FileDto, options?: { canView?: boolean; }) {
    if (!file) this.digitalFileUrl = null;
    else {
      const {
        canView = false
      } = options || {};
      this.digitalFileUrl = await file.getUrl(canView);
    }
  }

  async setImage(file: FileDto) {
    if (!file) this.image = null;
    else this.image = await file.getUrl(true);
  }

  setIsBookmarked(isBookMarked: boolean) {
    this.isBookMarked = isBookMarked;
  }

  toPublic() {
    return {
      _id: this._id,
      performerId: this.performerId,
      digitalFileId: this.digitalFileId,
      image: this.image,
      type: this.type,
      name: this.name,
      slug: this.slug,
      description: this.description,
      status: this.status,
      price: this.price,
      stock: this.stock,
      performer: this.performer,
      isBookMarked: this.isBookMarked,
      stats: this.stats,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}
