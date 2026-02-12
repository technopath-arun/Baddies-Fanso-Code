import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { UserDto } from 'src/modules/user/dtos';
import { PerformerDto } from 'src/modules/performer/dtos';

export interface IRecipient {
  source: string;
  sourceId: ObjectId;
}

export class ConversationDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  type: string;

  @Expose()
  name: string;

  @Expose()
  @Transform(({ obj }) => obj.recipients)
  recipients: IRecipient[];

  @Expose()
  lastMessage: string;

  @Expose()
  @Transform(({ obj }) => obj.lastSenderId)
  lastSenderId: ObjectId;

  @Expose()
  lastMessageCreatedAt: Date;

  @Expose()
  @Transform(({ obj }) => obj.meta)
  meta: Record<string, any>;

  @Expose()
  recipientInfo: Record<string, any>;

  @Expose()
  totalNotSeenMessages: number;

  @Expose()
  isSubscribed: boolean;

  @Expose()
  isBlocked: boolean;

  @Expose()
  @Transform(({ obj }) => obj.streamId)
  streamId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;

    return plainToInstance(ConversationDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  public getRoomName() {
    return `conversation-${this.type}-${this._id}`;
  }

  public setRecipientInfo(recipient: UserDto | PerformerDto) {
    if (!recipient) this.recipientInfo = null;
    else {
      this.recipientInfo = recipient.toPublicResponse();
    }
  }

  public setIsSubscribed(isSubscribed: boolean) {
    this.isSubscribed = isSubscribed;
  }

  public setIsBlocked(isBlocked: boolean) {
    this.isBlocked = isBlocked;
  }
}
