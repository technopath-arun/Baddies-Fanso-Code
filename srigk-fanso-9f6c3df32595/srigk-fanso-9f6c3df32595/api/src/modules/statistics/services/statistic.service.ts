import { Injectable } from '@nestjs/common';
import { STATUS_ACTIVE, STATUS_INACTIVE } from 'src/modules/user/constants';
import { ORDER_STATUS } from 'src/modules/order/constants';
import { UserService } from 'src/modules/user/services';
import { PerformerService } from 'src/modules/performer/services';
import { EarningService } from 'src/modules/earning/services/earning.service';
import { FeedService } from 'src/modules/feed/services';
import { OrderService } from 'src/modules/order/services';
import {
  GalleryService, PhotoService, ProductService, VideoService
} from 'src/modules/performer-assets/services';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';

@Injectable()
export class StatisticService {
  constructor(
    private readonly userService: UserService,
    private readonly performerSerive: PerformerService,
    private readonly earningService: EarningService,
    private readonly orderService: OrderService,
    private readonly feedService: FeedService,
    private readonly videoService: VideoService,
    private readonly photoService: PhotoService,
    private readonly productService: ProductService,
    private readonly galleryService: GalleryService,
    private readonly subscriptionService: SubscriptionService
  ) { }

  public async stats(): Promise<any> {
    const [totalActiveUsers, totalInactiveUsers, totalPendingUsers,
      totalActivePerformers, totalInactivePerformers, totalPendingPerformers] = await Promise.all([
      this.userService.countByStatus(STATUS_ACTIVE),
      this.userService.countByStatus(STATUS_INACTIVE),
      this.userService.countByVerifiedEmail(false),
      this.performerSerive.countByStatus(STATUS_ACTIVE),
      this.performerSerive.countByStatus(STATUS_INACTIVE),
      this.performerSerive.countByVerifiedDocument(false)
    ]);
    const [totalGalleries, totalPhotos, totalVideos, totalProducts, totalPosts, totalSubscribers] = await Promise.all([
      this.galleryService.totalGalleries(),
      this.photoService.totalPhotos(),
      this.videoService.totalVideos(),
      this.productService.totalProducts(),
      this.feedService.totalPosts(),
      this.subscriptionService.totalSubscriptions()
    ]);
    return {
      totalActiveUsers,
      totalInactiveUsers,
      totalPendingUsers,
      totalActivePerformers,
      totalInactivePerformers,
      totalPendingPerformers,
      totalPosts,
      totalGalleries,
      totalPhotos,
      totalVideos,
      totalProducts,
      totalSubscribers
    };
  }

  public async earnings(): Promise<any> {
    const [totalDeliveredOrders, totalShippingdOrders, totalRefundedOrders, totalGrossPrice, totalNetPrice] = await Promise.all([
      this.orderService.countByDeliveryStatus(ORDER_STATUS.DELIVERED),
      this.orderService.countByDeliveryStatus(ORDER_STATUS.SHIPPING),
      this.orderService.countByDeliveryStatus(ORDER_STATUS.REFUNDED),
      this.earningService.totalGrossAmount(),
      this.earningService.totalNetAmount()
    ]);
    return {
      totalDeliveredOrders,
      totalShippingdOrders,
      totalRefundedOrders,
      totalGrossPrice,
      totalNetPrice,
      // eslint-disable-next-line no-unsafe-optional-chaining
      totalPriceCommission: totalGrossPrice - totalNetPrice
    };
  }
}
