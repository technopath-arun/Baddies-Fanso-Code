import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SocketUserService } from 'src/modules/socket/services/socket-user.service';
import { UserDto } from 'src/modules/user/dtos';
import { ObjectId } from 'mongodb';
import { NotificationMessage } from '../schemas';

@Injectable()
export class NotificationMessageService {
  constructor(
    @InjectModel(NotificationMessage.name) private readonly NotificationMessageModel: Model<NotificationMessage>,
    private readonly socketUserService: SocketUserService
  ) { }

  public async recipientReadAllMessageInConversation(user: UserDto, conversationId: string): Promise<any> {
    await this.NotificationMessageModel.updateOne({
      recipientId: user._id,
      conversationId
    }, { totalNotReadMessage: 0 });
    const total = await this.countTotalUnreadMessage(user._id);
    await this.socketUserService.emitToUsers(user._id, 'nofify_read_messages_in_conversation', total);
    return { ok: true };
  }

  public async countTotalUnreadMessage(userId: ObjectId): Promise<any> {
    const notifications = await this.NotificationMessageModel.find({
      recipientId: userId,
      totalNotReadMessage: { $gt: 0 }
    }).lean();
    const total = notifications.length;
    return { total };
  }
}
