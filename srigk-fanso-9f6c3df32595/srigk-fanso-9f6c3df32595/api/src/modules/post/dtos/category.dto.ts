import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class CategoryDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  type: string;

  @Expose()
  @Transform(({ obj }) => obj.parentId)
  parentId: ObjectId;

  @Expose()
  title: string;

  @Expose()
  slug: string;

  @Expose()
  description: string;

  @Expose()
  @Transform(({ obj }) => obj.updatedBy)
  updatedBy: any;

  @Expose()
  @Transform(({ obj }) => obj.createdBy)
  createdBy: any;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(CategoryDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }
}
