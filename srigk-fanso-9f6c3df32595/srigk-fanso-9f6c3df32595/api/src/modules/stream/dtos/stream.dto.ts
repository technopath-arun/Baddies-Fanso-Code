import { Expose, Transform, plainToInstance } from 'class-transformer';
import moment = require('moment');
import { ObjectId } from 'mongodb';
import { PerformerDto } from 'src/modules/performer/dtos';
import { SubscriptionDto } from 'src/modules/subscription/dtos/subscription.dto';

export declare type StreamType = 'public' | 'group' | 'private';

export class StreamDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.performerId)
  performerId: ObjectId;

  @Expose()
  performerInfo: Partial<PerformerDto>;

  @Expose()
  title: string;

  @Expose()
  description: string;

  @Expose()
  type: string;

  @Expose()
  sessionId: string;

  @Expose()
  isStreaming: boolean;

  @Expose()
  streamingTime: number;

  @Expose()
  lastStreamingTime: Date;

  @Expose()
  isFree: boolean;

  @Expose()
  price: number;

  @Expose()
  @Transform(({ obj }) => obj.conversationId)
  conversationId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.stats)
  stats: {
    members: number;
    likes: number;
  };

  @Expose()
  isSubscribed: boolean;

  @Expose()
  hasPurchased: boolean;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  public static fromModel(model) {
    if (!model) return null;
    return plainToInstance(StreamDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  setPerformerInfo(performer: PerformerDto) {
    if (!performer) this.performerInfo = null;
    else this.performerInfo = performer.toSearchResponse();
  }

  setPurchased(hasPurchased: boolean) {
    this.hasPurchased = hasPurchased;
  }

  setIsSubscribed(isSubscribed: boolean | SubscriptionDto) {
    if (!isSubscribed) this.isSubscribed = false;
    else if (typeof isSubscribed === 'boolean') this.isSubscribed = isSubscribed;
    else {
      this.isSubscribed = moment().isBefore(isSubscribed.expiredAt);
    }
  }

  toResponse(includePrivateInfo = false) {
    const publicInfo = {
      _id: this._id,
      title: this.title,
      description: this.description,
      isStreaming: this.isStreaming,
      isFree: this.isFree,
      price: this.price,
      performerId: this.performerId,
      performerInfo: this.performerInfo,
      type: this.type,
      sessionId: this.sessionId,
      stats: this.stats,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      isSubscribed: this.isSubscribed,
      conversationId: this.conversationId,
      hasPurchased: this.hasPurchased
    };
    if (!includePrivateInfo) {
      return publicInfo;
    }

    return {
      ...publicInfo,
      streamingTime: this.streamingTime,
      lastStreamingTime: this.lastStreamingTime
    };
  }
}
