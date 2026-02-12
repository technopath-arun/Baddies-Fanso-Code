import {
  WebSocketGateway,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage
} from '@nestjs/websockets';
import { Inject, forwardRef } from '@nestjs/common';
import { Socket } from 'socket.io';
import { AuthService } from 'src/modules/auth/services';
import { pick } from 'lodash';
import { QueueMessageService } from 'src/kernel';
import {
  MEMBER_LIVE_STREAM_CHANNEL,
  MODEL_LIVE_STREAM_CHANNEL,
  LIVE_STREAM_EVENT_NAME
} from 'src/modules/stream/constant';
import { SocketUserService } from '../services/socket-user.service';
import {
  USER_SOCKET_CONNECTED_CHANNEL,
  USER_SOCKET_EVENT,
  PERFORMER_SOCKET_CONNECTED_CHANNEL
} from '../constants';

@WebSocketGateway()
export class WsUserConnectedGateway
implements OnGatewayConnection, OnGatewayDisconnect {
  constructor(
    private readonly queueEventService: QueueMessageService,
    @Inject(forwardRef(() => SocketUserService))
    private readonly socketUserService: SocketUserService,
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService
  ) { }

  @SubscribeMessage('connect')
  async handleConnection(client: any): Promise<void> {
    if (!client.handshake.query.token) {
      return;
    }
    await this.login(client, client.handshake.query.token);
  }

  @SubscribeMessage('disconnect')
  async handleDisconnect(client: any) {
    if (!client.handshake.query.token) {
      return;
    }
    await this.logout(client, client.handshake.query.token);
  }

  @SubscribeMessage('auth/login')
  async handleLogin(client: Socket, payload: { token: string }) {
    if (!payload || !payload.token) {
      return;
    }

    await this.login(client, payload.token);
  }

  @SubscribeMessage('auth/logout')
  async handleLogout(client: Socket, payload: { token: string }) {
    if (!payload || !payload.token) {
      return;
    }

    await this.logout(client, payload.token);
  }

  async login(client: any, token: string) {
    const decodeded = await this.authService.verifySession(token);
    if (!decodeded) {
      return;
    }
    await this.socketUserService.addConnection(decodeded.sourceId, client.id);
    // eslint-disable-next-line no-param-reassign
    client.authUser = pick(decodeded, ['source', 'sourceId', 'authId']);
    if (decodeded.source === 'user') {
      await this.queueEventService.publish(USER_SOCKET_CONNECTED_CHANNEL, {
        channel: USER_SOCKET_CONNECTED_CHANNEL,
        eventName: USER_SOCKET_EVENT.CONNECTED,
        data: client.authUser
      });
    }
    if (decodeded.source === 'performer') {
      await this.queueEventService.publish(PERFORMER_SOCKET_CONNECTED_CHANNEL, {
        channel: PERFORMER_SOCKET_CONNECTED_CHANNEL,
        eventName: USER_SOCKET_EVENT.CONNECTED,
        data: client.authUser
      });
    }
  }

  async logout(client: any, token: string) {
    const decodeded = await this.authService.verifySession(token);
    if (!decodeded) {
      return;
    }
    if (!client.authUser) {
      return;
    }
    const connectionLen = await this.socketUserService.removeConnection(
      decodeded.sourceId,
      client.id
    );
    if (connectionLen) {
      // TODO something?
      return;
    }
    // eslint-disable-next-line no-param-reassign
    client.authUser = pick(decodeded, ['source', 'sourceId', 'authId']);
    if (decodeded.source === 'user') {
      await Promise.all([
        this.queueEventService.publish(USER_SOCKET_CONNECTED_CHANNEL, {
          channel: USER_SOCKET_CONNECTED_CHANNEL,
          eventName: USER_SOCKET_EVENT.DISCONNECTED,
          data: client.authUser
        }),
        this.queueEventService.publish(MEMBER_LIVE_STREAM_CHANNEL, {
          channel: MEMBER_LIVE_STREAM_CHANNEL,
          eventName: LIVE_STREAM_EVENT_NAME.DISCONNECTED,
          data: decodeded.sourceId
        })
      ]);
    }
    if (decodeded.source === 'performer') {
      await Promise.all([
        this.queueEventService.publish(PERFORMER_SOCKET_CONNECTED_CHANNEL, {
          channel: PERFORMER_SOCKET_CONNECTED_CHANNEL,
          eventName: USER_SOCKET_EVENT.DISCONNECTED,
          data: client.authUser
        }),
        this.queueEventService.publish(MODEL_LIVE_STREAM_CHANNEL, {
          channel: MODEL_LIVE_STREAM_CHANNEL,
          eventName: LIVE_STREAM_EVENT_NAME.DISCONNECTED,
          data: decodeded.sourceId
        })
      ]);
    }
  }
}
