import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { TOKEN_TRANSACTION_SUCCESS_CHANNEL } from 'src/modules/token-transaction/constants';
import { TokenTransactionDto } from 'src/modules/token-transaction/dtos';
import { UserService } from 'src/modules/user/services';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE, REF_SOURCE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_TIP_NOTIFICATION = 'HANDLE_TIP_NOTIFICATION';

@Injectable()
export class TipNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly userService: UserService
  ) {
    this.queueEventService.subscribe(
      TOKEN_TRANSACTION_SUCCESS_CHANNEL,
      HANDLE_TIP_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (![EVENT.CREATED].includes(eventName)) return;
    const transaction = event.data as TokenTransactionDto;
    // if (![PURCHASE_ITEM_TYPE.TIP, PURCHASE_ITEM_TYPE.STREAM_TIP].includes(transaction.type)) return;

    // load user info and create notification
    const user = await this.userService.findById(transaction.sourceId);
    if (!user) return;
    const userDto = user.toPublicResponse();

    const message = `${user.name} tipped $${transaction.totalPrice.toFixed(2)}!`;
    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.TIP,
      action: eventName,
      userId: transaction.targetId,
      refSource: REF_SOURCE.PERFORMER,
      refId: transaction.targetId || transaction.performerId,
      createdBy: transaction.sourceId,
      title: 'Received a tip!',
      message,
      thumbnail: userDto.avatar || ''
    }, true);

    await this.queueEventService.publish(NOTIFICATION_CHANNEL, {
      eventName: EVENT.CREATED,
      channel: NOTIFICATION_CHANNEL,
      data: notification
    });
  }
}
