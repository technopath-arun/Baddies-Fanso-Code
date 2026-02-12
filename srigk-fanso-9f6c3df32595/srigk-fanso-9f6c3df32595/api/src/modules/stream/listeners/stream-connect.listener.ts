import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { SocketUserService } from 'src/modules/socket/services/socket-user.service';
import {
  MEMBER_LIVE_STREAM_CHANNEL,
  MODEL_LIVE_STREAM_CHANNEL,
  LIVE_STREAM_EVENT_NAME
} from 'src/modules/stream/constant';
import { PerformerService } from 'src/modules/performer/services';
import { UserService } from 'src/modules/user/services';
import { InjectModel } from '@nestjs/mongoose';
import { Stream } from '../schemas';

const USER_LIVE_STREAM_DISCONNECTED = 'USER_LIVE_STREAM_CONNECTED';
const MODEL_LIVE_STREAM_DISCONNECTED = 'MODEL_LIVE_STREAM_CONNECTED';

@Injectable()
export class StreamConnectListener {
  constructor(
    @InjectModel(Stream.name) private readonly StreamModel: Model<Stream>,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    private readonly queueEventService: QueueMessageService,
    private readonly socketUserService: SocketUserService
  ) {
    this.queueEventService.subscribe(
      MEMBER_LIVE_STREAM_CHANNEL,
      USER_LIVE_STREAM_DISCONNECTED,
      this.userDisconnectHandler.bind(this)
    );
    this.queueEventService.subscribe(
      MODEL_LIVE_STREAM_CHANNEL,
      MODEL_LIVE_STREAM_DISCONNECTED,
      this.modelDisconnectHandler.bind(this)
    );
  }

  async userDisconnectHandler({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== LIVE_STREAM_EVENT_NAME.DISCONNECTED) {
      return;
    }

    const sourceId = event.data;
    const user = sourceId && await this.userService.findById(sourceId);
    if (!user) {
      return;
    }
    const connectedRedisRooms = await this.socketUserService.userGetAllConnectedRooms(
      sourceId
    );
    if (!connectedRedisRooms.length) {
      return;
    }
    await Promise.all(
      connectedRedisRooms.map((id) => this.socketUserService.removeConnectionFromRoom(id, sourceId))
    );

    const conversationIds = connectedRedisRooms.map((id) => this.deserializeConversationId(id));
    await Promise.all(
      connectedRedisRooms.map(
        (id, index) => conversationIds[index]
          && this.socketUserService.emitToRoom(
            id,
            `message_created_conversation_${conversationIds[index]}`,
            {
              text: `${user?.name || user?.username || 'N/A'} left`,
              _id: conversationIds[index],
              conversationId: conversationIds[index],
              isSystem: true
            }
          )
      )
    );
  }

  async modelDisconnectHandler({ data: event }: QueueEvent<Record<string, any>>) {
    if (event.eventName !== LIVE_STREAM_EVENT_NAME.DISCONNECTED) {
      return;
    }
    const sourceId = event.data;
    const model = await this.performerService.findById(sourceId);
    if (!model) {
      return;
    }
    const connectedRedisRooms = await this.socketUserService.userGetAllConnectedRooms(sourceId);
    connectedRedisRooms.length > 0 && await connectedRedisRooms.map((r) => this.socketUserService.removeConnectionFromRoom(r, sourceId));
    await this.StreamModel.updateMany(
      { performerId: model._id },
      { $set: { isStreaming: 0, lastStreamingTime: new Date() } }
    );
  }

  deserializeConversationId(str: string) {
    const strs = str.split('-');
    if (!strs.length) return '';

    return strs[strs.length - 1];
  }
}
