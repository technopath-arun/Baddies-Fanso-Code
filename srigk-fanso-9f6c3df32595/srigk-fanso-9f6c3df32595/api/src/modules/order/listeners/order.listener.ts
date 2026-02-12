import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { Model } from 'mongoose';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import {
  TOKEN_TRANSACTION_SUCCESS_CHANNEL, PURCHASE_ITEM_TYPE,
  PURCHASE_ITEM_STATUS
} from 'src/modules/token-transaction/constants';
import { EVENT } from 'src/kernel/constants';
import { ProductService } from 'src/modules/performer-assets/services';
import { PRODUCT_TYPE } from 'src/modules/performer-assets/constants';
import { MailerService } from 'src/modules/mailer';
import { UserService } from 'src/modules/user/services';
import { PerformerService } from 'src/modules/performer/services';
import { TokenTransactionDto } from 'src/modules/token-transaction/dtos';
import { PerformerDto } from 'src/modules/performer/dtos';
import { AuthService } from 'src/modules/auth/services';
import { FileService } from 'src/modules/file/services';
import { UserDto } from 'src/modules/user/dtos';
import { InjectModel } from '@nestjs/mongoose';
import { ProductDto } from 'src/modules/performer-assets/dtos';
import { ORDER_STATUS } from '../constants';
import { OrderDto } from '../dtos';
import { Order, ShippingAddress } from '../schemas';

const ORDER_TOPIC = 'ORDER_TOPIC';

@Injectable()
export class OrderListener {
  constructor(
    @InjectModel(Order.name) private readonly OrderModel: Model<Order>,
    @InjectModel(ShippingAddress.name) private readonly ShippingAddressModel: Model<ShippingAddress>,

    private readonly productService: ProductService,
    @Inject(forwardRef(() => ProductService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly queueEventService: QueueMessageService,
    private readonly mailService: MailerService,
    private readonly authService: AuthService,
    private readonly fileService: FileService
  ) {
    this.queueEventService.subscribe(
      TOKEN_TRANSACTION_SUCCESS_CHANNEL,
      ORDER_TOPIC,
      this.handleListen.bind(this)
    );
  }

  public async handleListen(
    { data: event }: QueueEvent<Record<string, any>>
  ): Promise<OrderDto> {
    if (event.eventName !== EVENT.CREATED) {
      return;
    }
    const transaction = event.data as any;
    if (!transaction || transaction.status !== PURCHASE_ITEM_STATUS.SUCCESS || (transaction?.type !== PURCHASE_ITEM_TYPE.PRODUCT)) {
      return;
    }
    const {
      shippingInfo, performerId, sourceId, totalPrice, products
    } = transaction as TokenTransactionDto;
    const [performer, user, product] = await Promise.all([
      this.performerService.findById(performerId),
      this.userService.findById(sourceId),
      this.productService.findById(transaction.targetId)
    ]);
    // because single purchase
    const _product = products[0];
    const address = shippingInfo?.deliveryAddressId && await this.ShippingAddressModel.findById(shippingInfo?.deliveryAddressId);
    const deliveryAddress = address ? `${(address?.name || '').toUpperCase()} - ${address?.streetNumber} ${address?.streetAddress || ''}, ${address?.ward || ''}, ${address?.district || ''}, ${address?.city || ''}, ${address?.state || ''} ${address?.zipCode || ''}, ${address?.country || ''}` : '';
    const order = await this.OrderModel.create({
      transactionId: transaction._id,
      performerId: transaction.performerId,
      userId: transaction.sourceId,
      orderNumber: transaction._id.toString().slice(16, 24).toUpperCase(),
      shippingCode: '',
      productId: _product.productId,
      unitPrice: _product.price,
      quantity: _product.quantity || 0,
      totalPrice,
      deliveryAddressId: shippingInfo?.deliveryAddressId || null,
      deliveryAddress,
      deliveryStatus: product.type === PRODUCT_TYPE.DIGITAL ? ORDER_STATUS.DELIVERED : ORDER_STATUS.PROCESSING,
      phoneNumber: shippingInfo?.phoneNumber,
      userNote: shippingInfo?.userNote,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    if (product.type === PRODUCT_TYPE.DIGITAL) {
      await this.sendDigitalProductLink(product, order, user, performer);
    } else {
      await this.sendPhysicalProduct(product, order, user, performer);
    }
  }

  private async sendDigitalProductLink(product: ProductDto, order: Order, user: UserDto, performer: PerformerDto) {
    if (!user.email) return;
    const auth = await this.authService.findBySource({ source: 'user', sourceId: user._id });
    const token = auth && await this.authService.updateAuthSession('user', auth.sourceId);
    const file = await this.fileService.findById(product.digitalFileId);
    if (file) {
      const digitalLink = file.getUrl(true, {
        productId: product._id.toString(),
        token: token || ''
      });
      user?.email && await this.mailService.send({
        subject: 'Digital file',
        to: user.email,
        data: {
          performerName: performer?.name || performer?.username,
          userName: user?.name || user?.username,
          order: { ...OrderDto.fromModel(order), name: product.name, description: product.description },
          digitalLink
        },
        template: 'send-user-digital-product'
      });
    }
  }

  private async sendPhysicalProduct(product: ProductDto, order: Order, user: UserDto, performer: PerformerDto) {
    if (!performer.email) return;
    await this.mailService.send({
      subject: 'Product has been ordered',
      to: performer.email,
      data: {
        performerName: performer?.name || performer?.username,
        userName: user?.name || user?.username,
        order: { ...OrderDto.fromModel(order), name: product.name, description: product.description }
      },
      template: 'performer-physical-product'
    });
  }
}
