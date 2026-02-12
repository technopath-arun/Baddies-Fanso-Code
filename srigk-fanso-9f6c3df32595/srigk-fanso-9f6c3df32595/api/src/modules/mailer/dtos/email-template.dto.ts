import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class EmailTemplateDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  name: string;

  @Expose()
  description: string;

  @Expose()
  key: string;

  @Expose()
  subject: string;

  @Expose()
  content: string;

  @Expose()
  layout: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(EmailTemplateDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }
}
