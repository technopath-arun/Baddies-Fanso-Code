/* eslint-disable no-param-reassign */
import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { FilterQuery, Model } from 'mongoose';
import { PageableData } from 'src/kernel';
import { toObjectId } from 'src/kernel/helpers/string.helper';
import { UserDto } from 'src/modules/user/dtos';
import { UserService } from 'src/modules/user/services';
import { InjectModel } from '@nestjs/mongoose';
import { NotificationDto } from '../notification.dto';
import { SearchNotificationPayload } from '../payloads';
import { NotificationDocument, Notification } from '../schemas';

@Injectable()
export class NotificationSearchService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService
  ) { }

  private async populateUserInfomation(data: any[]) {
    const userIds = data.map((item) => item.createdBy);
    const users = userIds.length ? await this.userService.findByIds(userIds) : [];
    return data.map((item) => {
      const user = users.find((u) => u._id.toString() === item.createdBy.toString());
      if (user) {
        item.creator = user.toResponse();
      }
      return item;
    });
  }

  async search(
    payload: SearchNotificationPayload,
    currentUser: UserDto
  ): Promise<PageableData<NotificationDto>> {
    const query: FilterQuery<any> = {
      userId: toObjectId(currentUser._id)
    };

    if (payload.status === 'read') query.readAt = { $exists: true };
    if (payload.type) query.type = payload.type || 'performer';

    const sort = {
      [payload.sortBy || 'creadtedAt']: payload.sort || 'desc'
    };
    const [notifications, total] = await Promise.all([
      this.notificationModel
        .find(query)
        .limit(+payload.limit)
        .skip(+payload.offset)
        .sort(sort as any)
        .lean(),
      this.notificationModel.countDocuments(query)
    ]);
    const data = await this.populateUserInfomation(notifications);
    return {
      data,
      total
    };
  }

  async getTotalUnread(userId: string | ObjectId): Promise<any> {
    const query = { userId, read: false };
    return this.notificationModel.countDocuments(query);
  }
}
