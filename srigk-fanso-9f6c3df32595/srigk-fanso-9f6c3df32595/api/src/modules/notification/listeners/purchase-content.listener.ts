import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { PURCHASE_ITEM_TYPE, TOKEN_TRANSACTION_SUCCESS_CHANNEL } from 'src/modules/token-transaction/constants';
import { TokenTransactionDto } from 'src/modules/token-transaction/dtos';
import { UserService } from 'src/modules/user/services';
import { NOTIFICATION_CHANNEL, NOTIFICATION_TYPE } from '../notification.constant';
import { NotificationService } from '../services';

const HANDLE_PURCHASE_PPV_NOTIFICATION = 'HANDLE_PURCHASE_PPV_NOTIFICATION';

@Injectable()
export class PurchaseContentNotificationListener {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queueEventService: QueueMessageService,
    private readonly userService: UserService
  ) {
    this.queueEventService.subscribe(
      TOKEN_TRANSACTION_SUCCESS_CHANNEL,
      HANDLE_PURCHASE_PPV_NOTIFICATION,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (![EVENT.CREATED].includes(eventName)) return;
    const transaction = event.data as TokenTransactionDto;
    if (![
      PURCHASE_ITEM_TYPE.FEED,
      PURCHASE_ITEM_TYPE.VIDEO,
      PURCHASE_ITEM_TYPE.GALLERY,
      PURCHASE_ITEM_TYPE.PRODUCT,
      PURCHASE_ITEM_TYPE.PUBLIC_CHAT,
      PURCHASE_ITEM_TYPE.MESSAGE
    ].includes(transaction.type)) return;

    // load user info and create notification
    const user = await this.userService.findById(transaction.sourceId);
    if (!user) return;
    const userDto = user.toPublicResponse();
    const message = `${user.name} purchased PPV ${transaction.type} content $${transaction.totalPrice.toFixed(2)}!`;
    const notification = await this.notificationService.create({
      type: NOTIFICATION_TYPE.PURCHASE,
      action: eventName,
      userId: transaction.performerId,
      refSource: transaction.target,
      refId: transaction.targetId,
      createdBy: transaction.sourceId,
      title: 'Purchased your PPV!',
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
