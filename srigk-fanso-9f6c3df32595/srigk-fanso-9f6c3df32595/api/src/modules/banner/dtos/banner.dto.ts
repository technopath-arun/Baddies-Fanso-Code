import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { FileDto } from 'src/modules/file';

export class BannerDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.fileId)
  fileId: ObjectId;

  @Expose()
  title: string;

  @Expose()
  description: string;

  @Expose()
  link: string;

  @Expose()
  status: string;

  @Expose()
  position: string;

  @Expose()
  processing: boolean;

  @Expose()
  photo: Record<string, any>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(BannerDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  async setPhoto(file: FileDto) {
    if (!file) return;

    this.photo = {
      url: await file.getUrl(true),
      thumbnails: await file.getThumbnails(),
      width: file.width,
      height: file.height
    };
  }
}
