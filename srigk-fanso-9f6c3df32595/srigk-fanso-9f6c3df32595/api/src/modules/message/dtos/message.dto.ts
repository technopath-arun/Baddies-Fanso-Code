import { Expose, Transform, plainToInstance } from 'class-transformer';
import { UserDto } from 'src/modules/user/dtos';
import { PerformerDto } from 'src/modules/performer/dtos';
import { FileDto } from 'src/modules/file';
import { ObjectId } from 'mongodb';

export class MessageDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.conversationId)
  conversationId: ObjectId;

  @Expose()
  type: string;

  @Expose()
  @Transform(({ obj }) => obj.fileId)
  fileId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.fileIds)
  fileIds: ObjectId[];

  @Expose()
  files: Array<Record<string, any>>;

  @Expose()
  text: string;

  @Expose()
  @Transform(({ obj }) => obj.senderId)
  senderId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.meta)
  meta: Record<string, any>;

  @Expose()
  fileUrl: string;

  @Expose()
  senderInfo: Partial<UserDto | PerformerDto>;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  @Expose()
  isBought: boolean;

  @Expose()
  isSale: boolean;

  @Expose()
  price: number;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(MessageDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setSenderInfo(user: UserDto | PerformerDto) {
    if (!user) this.senderInfo = null;
    else {
      this.senderInfo = user.toPublicResponse();
    }
  }

  async setFiles(files: FileDto[], options?: {
    canView?: boolean,
    showThumbnails?: boolean;
  }) {
    const {
      canView = false,
      showThumbnails = true
    } = options || {};
    this.files = await files.reduce(async (cb, file) => {
      const results = await cb;
      const f = await file.toPublicResponse({
        canView,
        showThumbnails
      });

      results.push(f);
      return results;
    }, [] as any);
  }
}
