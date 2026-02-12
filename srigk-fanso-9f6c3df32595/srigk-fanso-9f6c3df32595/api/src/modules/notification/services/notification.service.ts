import { Injectable } from '@nestjs/common';
import { merge } from 'lodash';
import { ObjectId } from 'mongodb';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { CreateNotificationOptions } from '../notification.interface';
import { Notification, NotificationDocument } from '../schemas';

@Injectable()
export class NotificationService {
  constructor(
    @InjectModel(Notification.name)
          private readonly notificationModel: Model<NotificationDocument>

  ) { }

  async create(options: CreateNotificationOptions, seperated = false) {
    if (seperated) {
      return this.notificationModel.create({
        ...options,
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }

    const notification = await this.notificationModel.findOne({
      type: options.type,
      action: options.action,
      userId: options.userId,
      createdBy: options.createdBy
    });

    if (!notification) {
      return this.notificationModel.create(options);
    }
    merge(notification, options);
    notification.updatedAt = new Date();
    notification.read = false;
    await notification.save();
    return notification;
  }

  async read(id: string | ObjectId) {
    await this.notificationModel.updateOne({ _id: id }, {
      $set: {
        read: true
      }
    });
    return true;
  }

  async readAll(userId: string | ObjectId) {
    return this.notificationModel.updateMany({ userId }, {
      $set: {
        read: true
      }
    });
  }
}
