import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Injectable } from '@nestjs/common';
import { EVENT } from 'src/kernel/constants';
import { Model } from 'mongoose';
import {
  PURCHASE_ITEM_STATUS
} from 'src/modules/token-transaction/constants';
import { SocketUserService } from 'src/modules/socket/services/socket-user.service';
import { ORDER_STATUS, REFUND_ORDER_CHANNEL } from 'src/modules/order/constants';
import { OrderDto } from 'src/modules/order/dtos';
import { SettingService } from 'src/modules/settings';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { MailerService } from 'src/modules/mailer';
import { UserService } from 'src/modules/user/services';
import { PerformerService } from 'src/modules/performer/services';
import { InjectModel } from '@nestjs/mongoose';
import { OrderService } from 'src/modules/order/services';
import { TokenTransactionService } from 'src/modules/token-transaction/services';
import { ObjectId } from 'mongodb';
import { EarningDto } from '../dtos';
import { Earning } from '../schemas/earning.schema';

const HANDLE_REFUND_ORDER_EARNING_TOPIC = 'HANDLE_REFUND_ORDER_EARNING_TOPIC';

@Injectable()
export class HandleDeleteItemListener {
  constructor(
    @InjectModel(Earning.name) private readonly EarningModel: Model<Earning>,
    private readonly queueEventService: QueueMessageService,
    private readonly socketUserService: SocketUserService,
    private readonly mailerService: MailerService,
    private readonly userService: UserService,
    private readonly performerService: PerformerService,
    private readonly orderService: OrderService,
    private readonly tokenTransactionService: TokenTransactionService
  ) {
    this.queueEventService.subscribe(
      REFUND_ORDER_CHANNEL,
      HANDLE_REFUND_ORDER_EARNING_TOPIC,
      this.handleRefundOrder.bind(this)
    );
  }

  private async handleRefundOrder({ data: event }: QueueEvent<Record<string, any>>) {
    if (![EVENT.CREATED].includes(event.eventName)) {
      return;
    }
    const { transactionId }: OrderDto = event.data;
    if (!transactionId) return;
    const earning = await this.EarningModel.findOne({ transactionId });
    if (!earning) return;

    const dto = EarningDto.fromModel(earning);
    await Promise.all([
      this.orderService.updateDeliveryStatusByTransactionId(transactionId, ORDER_STATUS.REFUNDED),
      this.tokenTransactionService.updateStatusById(transactionId, PURCHASE_ITEM_STATUS.REFUNDED),
      this.userService.increaseBalance(earning.userId, earning.grossPrice),
      this.performerService.increaseBalance(earning.performerId, -earning.netPrice),
      this.notifyUserBalance(dto),
      this.notifyPerformerBalance(earning.performerId, -earning.netPrice),
      this.EarningModel.deleteOne({ _id: earning._id })
    ]);

    const order = await this.orderService.findByTransactionId(transactionId);
    const adminEmail = SettingService.getValueByKey(SETTING_KEYS.ADMIN_EMAIL);
    order && adminEmail && await this.mailerService.send({
      subject: 'Order Refunded',
      to: adminEmail,
      data: {
        orderNumber: order.orderNumber
      },
      template: 'admin-refund-order'
    });
  }

  private async notifyPerformerBalance(performerId: ObjectId, token: number) {
    return this.socketUserService.emitToUsers(performerId, 'update_balance', {
      token
    });
  }

  private async notifyUserBalance(earning: EarningDto) {
    return this.socketUserService.emitToUsers(earning.userId, 'update_balance', {
      token: earning.grossPrice
    });
  }
}
