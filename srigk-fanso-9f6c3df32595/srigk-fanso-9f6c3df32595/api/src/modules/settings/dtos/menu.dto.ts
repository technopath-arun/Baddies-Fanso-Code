import { ObjectId } from 'mongodb';
import { Expose, Transform, plainToInstance } from 'class-transformer';

export class MenuDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  title: string;

  @Expose()
  path: string;

  @Expose()
  internal: boolean;

  @Expose()
  parentId: string;

  @Expose()
  help: string;

  @Expose()
  section: string;

  @Expose()
  public: boolean;

  @Expose()
  isPage: boolean;

  @Expose()
  ordering: number;

  @Expose()
  isNewTab: boolean;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;
    return plainToInstance(MenuDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  toPublic() {
    return {
      _id: this._id,
      title: this.title,
      path: this.path,
      help: this.help,
      section: this.section,
      internal: this.internal,
      ordering: this.ordering,
      isNewTab: this.isNewTab
    };
  }
}
