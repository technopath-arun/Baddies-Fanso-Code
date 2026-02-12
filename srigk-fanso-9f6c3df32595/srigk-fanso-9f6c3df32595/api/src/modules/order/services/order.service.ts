import {
  Injectable,
  Inject,
  forwardRef,
  ForbiddenException
} from '@nestjs/common';
import { PerformerService } from 'src/modules/performer/services';
import {
  ProductService
} from 'src/modules/performer-assets/services';
import {
  EntityNotFoundException, PageableData, QueueMessageService
} from 'src/kernel';
import {
  FilterQuery, Model, SortOrder
} from 'mongoose';
import * as moment from 'moment';
import { PerformerDto } from 'src/modules/performer/dtos';
import { MailerService } from 'src/modules/mailer';
import { uniq } from 'lodash';
import { UserService } from 'src/modules/user/services';
import { UserDto } from 'src/modules/user/dtos';
import { EVENT } from 'src/kernel/constants';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import {
  OrderSearchPayload, OrderUpdatePayload
} from '../payloads';
import {
  ORDER_STATUS, REFUND_ORDER_CHANNEL
} from '../constants';
import { OrderDto } from '../dtos';
import { Order } from '../schemas';
import { ShippingAddressService } from './shipping-address.service';
import { UpdateOrderDeliveryAddressPayload } from '../payloads/update-order-delivery-address.payload';

@Injectable()
export class OrderService {
  constructor(
    @InjectModel(Order.name)
    private readonly OrderModel: Model<Order>,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => ProductService))
    private readonly productService: ProductService,
    private readonly mailService: MailerService,
    private readonly queueEventService: QueueMessageService,
    private readonly shippingAddressService: ShippingAddressService
  ) { }

  public async findById(id: string | ObjectId): Promise<OrderDto> {
    const item = await this.OrderModel.findById(id);
    return OrderDto.fromModel(item);
  }

  public async findByIds(ids: string[] | ObjectId[]): Promise<OrderDto[]> {
    if (!ids.length) return [];
    const items = await this.OrderModel.find({ _id: { $in: ids } });
    return items.map((item) => OrderDto.fromModel(item));
  }

  public async findByTransactionId(transactionId: string | ObjectId): Promise<OrderDto> {
    const item = await this.OrderModel.findOne({ transactionId });
    return OrderDto.fromModel(item);
  }

  public async search(req: OrderSearchPayload, user: UserDto): Promise<PageableData<OrderDto>> {
    const query: FilterQuery<Order> = {
      performerId: user._id
    };
    if (user.roles && user.roles.includes('admin')) delete query.performerId;
    if (req.performerId) query.performerId = req.performerId;
    if (req.deliveryStatus) query.deliveryStatus = req.deliveryStatus;
    if (req.phoneNumber) query.phoneNumber = { $regex: req.phoneNumber };
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'updatedAt']: req.sort || -1
    };
    const [data, total] = await Promise.all([
      this.OrderModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.OrderModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const PIds = uniq(data.map((d) => d.performerId));
    const UIds = uniq(data.map((d) => d.userId));
    const productIds = uniq(data.map((d) => d.productId));

    const [performers, users, products] = await Promise.all([
      PIds.length ? this.performerService.findByIds(PIds) : [],
      UIds.length ? this.userService.findByIds(UIds) : [],
      productIds.length ? this.productService.findByIds(productIds) : []
    ]);

    const orders = data.map((order) => {
      const dto = OrderDto.fromModel(order);
      if (order.performerId) {
        const performerInfo = performers.find(
          (t) => t._id.toString() === order.performerId.toString()
        );
        dto.setPerformerInfo(performerInfo);
      }
      if (order.userId) {
        const userInfo = users.find(
          (t) => t._id.toString() === order.userId.toString()
        );
        dto.setUserInfo(userInfo);
      }
      if (order.productId) {
        const productInfo = products.find((p) => order.productId.toString() === p._id.toString());
        dto.setProductInfo(productInfo);
      }

      return dto;
    });
    return {
      data: orders,
      total
    };
  }

  public async getDetails(id: string | ObjectId): Promise<OrderDto> {
    const order = await this.findById(id);
    if (!order) {
      throw new EntityNotFoundException();
    }

    const [user, performer, product] = await Promise.all([
      this.userService.findById(order.userId),
      this.performerService.findById(order.performerId),
      this.productService.findById(order.productId)
    ]);
    order.setPerformerInfo(performer);
    order.setUserInfo(user);
    order.setProductInfo(product);
    return order;
  }

  public async update(id: string | ObjectId, payload: OrderUpdatePayload): Promise<{ success: boolean }> {
    const data = { ...payload };
    const order = await this.findById(id);
    if (!order) {
      throw new EntityNotFoundException();
    }

    await this.OrderModel.updateOne({ _id: id }, data);
    const [user, product] = await Promise.all([
      this.userService.findById(order.userId),
      this.productService.findById(order.productId)
    ]);
    if (data.deliveryStatus !== ORDER_STATUS.PROCESSING) {
      user?.email && await this.mailService.send({
        subject: 'Order Status Changed',
        to: user.email,
        data: {
          user,
          order: { ...order, shippingCode: data.shippingCode, name: product.name },
          oldDeliveryStatus: order.deliveryStatus,
          deliveryStatus: data.deliveryStatus
        },
        template: 'update-order-status'
      });
    }
    if (data.deliveryStatus === ORDER_STATUS.REFUNDED) {
      await this.queueEventService.publish(
        REFUND_ORDER_CHANNEL,
        {
          eventName: EVENT.CREATED,
          data: order
        }
      );
      user?.email && await this.mailService.send({
        subject: 'Order Refunded',
        to: user?.email,
        data: {
          orderNumber: order.orderNumber,
          userName: user?.name || user?.username
        },
        template: 'user-refunded-order'
      });
    }
    return { success: true };
  }

  public async userSearch(req: OrderSearchPayload, user: UserDto | PerformerDto) {
    const query: FilterQuery<Order> = {
      userId: user._id
    };
    if (req.deliveryStatus) query.deliveryStatus = req.deliveryStatus;
    if (req.phoneNumber) query.phoneNumber = { $regex: req.phoneNumber };
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gte: moment(req.fromDate).startOf('day').toDate(),
        $lte: moment(req.toDate).endOf('day').toDate()
      };
    }
    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'updatedAt']: req.sort || -1
    };
    const [data, total] = await Promise.all([
      this.OrderModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.OrderModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const PIds = uniq(data.map((d) => d.performerId));
    const productIds = uniq(data.map((d) => d.productId));
    const [performers, products] = await Promise.all([
      this.performerService.findByIds(PIds),
      this.productService.findByIds(productIds)
    ]);
    const orders = data.map((order) => {
      const dto = OrderDto.fromModel(order);
      if (order.performerId) {
        const performerInfo = performers.find(
          (t) => `${t?._id}` === `${order?.performerId}`
        );
        dto.setPerformerInfo(performerInfo);
        if (order.productId) {
          const productInfo = products.find((p) => `${order?.productId}` === `${p?._id}`);
          dto.setProductInfo(productInfo);
        }
      }
      return dto;
    });
    return {
      data: orders,
      total
    };
  }

  public async updateDeliveryAddress(id: string, payload: UpdateOrderDeliveryAddressPayload, user: UserDto) {
    const order = await this.findById(id);
    if (!order || !payload.deliveryAddressId) {
      throw new EntityNotFoundException();
    }
    if (`${order.userId}` !== `${user._id}`) throw new ForbiddenException();
    if (order.deliveryStatus !== ORDER_STATUS.PROCESSING) throw new ForbiddenException();
    if (order?.deliveryAddressId && payload?.deliveryAddressId && `${order?.deliveryAddressId}` !== `${payload?.deliveryAddressId}`) {
      const performer = await this.performerService.findById(order.performerId);
      performer?.email && await this.mailService.send({
        subject: 'Order Delivery Address Changed',
        to: performer?.email,
        data: {
          order
        },
        template: 'update-order-delivery-address'
      });
    }
    const address = await this.shippingAddressService.findById(payload.deliveryAddressId);
    await this.OrderModel.updateOne({ _id: order._id }, {
      deliveryAddressId: address?._id || null,
      deliveryAddress: address?.getAddressText() || ''
    });
    return this.findById(order._id);
  }

  public async updateDeliveryStatusByTransactionId(transactionId: string | ObjectId, deliveryStatus: string) {
    await this.OrderModel.updateMany({ transactionId }, {
      $set: {
        deliveryStatus
      }
    });
  }

  public async countByDeliveryStatus(deliveryStatus: string): Promise<number> {
    return this.OrderModel.countDocuments({ deliveryStatus });
  }
}
