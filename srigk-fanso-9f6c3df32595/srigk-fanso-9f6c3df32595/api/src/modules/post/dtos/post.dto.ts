import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserDto } from 'src/modules/user/dtos';

export class PostDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.authorId)
  authorId: ObjectId;

  @Expose()
  author: Record<string, any>;

  @Expose()
  type = 'post';

  @Expose()
  title: string;

  @Expose()
  slug: string;

  @Expose()
  ordering: number;

  @Expose()
  content: string;

  @Expose()
  shortDescription: string;

  @Expose()
  @Transform(({ obj }) => obj.categoryIds)
  categoryIds: ObjectId[] = [];

  @Expose()
  status = 'draft';

  @Expose()
  meta: any[] = [];

  @Expose()
  image: any;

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

    return plainToInstance(PostDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  public addAuthor(author: UserDto | PerformerDto) {
    if (!author) this.author = null;
    else this.author = author.toPublicResponse();
  }
}
