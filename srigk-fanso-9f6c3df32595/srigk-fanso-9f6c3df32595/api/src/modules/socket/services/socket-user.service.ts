import { Injectable, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { uniq } from 'lodash';
import { WebSocketServer, WebSocketGateway } from '@nestjs/websockets';
import { QueueMessageService, QueueService } from 'src/kernel';
import { ObjectId } from 'mongodb';
import { DBLoggerService } from 'src/modules/logger';
import { Job } from 'bullmq';
import { PERFORMER_SOCKET_CONNECTED_CHANNEL, USER_SOCKET_CONNECTED_CHANNEL, USER_SOCKET_EVENT } from '../constants';

export const CONNECTED_USER_REDIS_KEY = 'connected_users';
export const CONNECTED_ROOM_REDIS_KEY = 'user:';
const SCHEDULE_OFFLINE_SOCKETS = 'SCHEDULE_OFFLINE_SOCKETS';

/**
 * schedule time, need this flag to check in case
 */
const SCHEDULE_JOB_REPEAT_PATTERN = '*/1 * * * *'; // run job every minute

@Injectable()
@WebSocketGateway()
export class SocketUserService implements OnModuleInit {
  @WebSocketServer() server: any;

  constructor(
    private readonly queueService: QueueService,
    private readonly queueEventService: QueueMessageService,
    @InjectRedis() private readonly redisClient: Redis,
    private readonly logger: DBLoggerService
  ) {
  }

  onModuleInit() {
    this.defineJobs();
  }

  private async addJobQueue() {
    await this.queueService.add(SCHEDULE_OFFLINE_SOCKETS, SCHEDULE_OFFLINE_SOCKETS, {
      jobOptions: {
        repeat: {
          pattern: SCHEDULE_JOB_REPEAT_PATTERN
        },
        jobId: SCHEDULE_OFFLINE_SOCKETS,
        removeOnComplete: true,
        removeOnFail: true
      },
      jobUnique: true
    });
  }

  private async defineJobs() {
    await this.addJobQueue();
    this.queueService.processWorker(SCHEDULE_OFFLINE_SOCKETS, this.scheduleOfflineSockets.bind(this));
  }

  private async scheduleOfflineSockets(job: Job): Promise<void> {
    try {
      // compare with the same pattern, because if we change repeat patter, there are 2 jobs will be created and executed.
      if (!this.queueService.isInActiveQueueJob(job)) return;
      const {
        repeat
      } = job.opts;
      if (repeat.jobId !== SCHEDULE_OFFLINE_SOCKETS || repeat?.pattern !== SCHEDULE_JOB_REPEAT_PATTERN) return;

      // get all onine users in the redis and check if socket is exist
      const onlineUserIds = await this.redisClient.smembers(
        CONNECTED_USER_REDIS_KEY
      );
      await onlineUserIds.reduce(async (previousPromise, userId) => {
        await previousPromise;

        const socketIds = await this.redisClient.smembers(userId);
        // handle for single node only, for multi nodes, please check here
        // https://stackoverflow.com/questions/58977848/socket-io-with-socket-io-redis-get-all-socket-object-in-a-room
        const sockets = await this.server.fetchSockets();
        const connectedSockets = sockets.map((socket: any) => socket.id);
        // remove keys doesn't have in connected list and update status
        let hasOnline = false;
        await socketIds.reduce(async (lP, socketId) => {
          await lP;
          if (connectedSockets.includes(socketId)) {
            hasOnline = true;
          } else {
            await this.redisClient.srem(userId, socketId);
          }

          return Promise.resolve();
        }, Promise.resolve());

        if (!hasOnline) {
          await this.redisClient.srem(CONNECTED_USER_REDIS_KEY, userId);

          /**
           * emit offline, in this case we will send 2 events for both user and performer temperatyly
           */
          await this.queueEventService.publish(USER_SOCKET_CONNECTED_CHANNEL, {
            channel: USER_SOCKET_CONNECTED_CHANNEL,
            eventName: USER_SOCKET_EVENT.DISCONNECTED,
            data: {
              source: 'user',
              sourceId: userId
            }
          });
          await this.queueEventService.publish(PERFORMER_SOCKET_CONNECTED_CHANNEL, {
            channel: PERFORMER_SOCKET_CONNECTED_CHANNEL,
            eventName: USER_SOCKET_EVENT.DISCONNECTED,
            data: {
              source: 'performer',
              sourceId: userId
            }
          });
        }

        return Promise.resolve();
      }, Promise.resolve());
    } catch (e) {
      this.logger.error(e.stack || e, { context: 'scheduleOfflineSockets' });
    }
  }

  async addConnection(sourceId: string | ObjectId, socketId: string) {
    // TODO - pass config

    // add to online list
    await this.redisClient.sadd(CONNECTED_USER_REDIS_KEY, sourceId.toString());
    // add to set: source_id & sockets, to check connection lengths in future in needd?
    await this.redisClient.sadd(sourceId.toString(), socketId);

    // join this member into member room for feature use?
    // this.server.join(sourceId.toString());
  }

  async userGetAllConnectedRooms(id: string) {
    const results = await this.redisClient.smembers(CONNECTED_ROOM_REDIS_KEY + id);
    return results;
  }

  async removeConnection(sourceId: string | ObjectId, socketId: string) {
    await this.redisClient.srem(sourceId.toString(), socketId);

    // if hash is empty, remove conencted user
    const len = await this.redisClient.scard(sourceId.toString());
    if (!len) {
      await this.redisClient.srem(CONNECTED_USER_REDIS_KEY, sourceId.toString());
    }
    return len;
  }

  async addConnectionToRoom(roomId: string, id: string, value) {
    // await this.redisClient.hset('room-' + roomId, id , value);
    await this.redisClient.hset(`room-${roomId}`, id, `${value},${new Date().getTime()}`);
    await this.redisClient.sadd(CONNECTED_ROOM_REDIS_KEY + id, roomId);
  }

  async removeConnectionFromRoom(roomId: string, userId: string) {
    await this.redisClient.hdel(`room-${roomId}`, userId);
    await this.redisClient.srem(CONNECTED_ROOM_REDIS_KEY + userId, roomId);
  }

  async getConnectionValue(roomId: string, id: string) {
    const results = await this.redisClient.hmget(`room-${roomId}`, ...[id]);
    return results[0];
  }

  async getRoomUserConnections(roomId: string) {
    const results = await this.redisClient.hgetall(`room-${roomId}`);
    return results;
  }

  async countRoomUserConnections(roomId: string) {
    const total = await this.redisClient.hlen(`room-${roomId}`);
    return total;
  }

  async emitToUsers(userIds: string | ObjectId | string[] | ObjectId[], eventName: string, data: any) {
    const stringIds = uniq((Array.isArray(userIds) ? userIds : [userIds])).map((i) => i.toString());

    Promise.all(stringIds.map(async (userId) => {
      // TODO - check
      const socketIds = await this.redisClient.smembers(userId);
      (socketIds || []).forEach((socketId) => this.server.to(socketId).emit(eventName, data));
    }));
  }

  async emitToRoom(roomName: string, eventName: string, data: any) {
    this.server.to(roomName).emit(eventName, data);
  }
}
