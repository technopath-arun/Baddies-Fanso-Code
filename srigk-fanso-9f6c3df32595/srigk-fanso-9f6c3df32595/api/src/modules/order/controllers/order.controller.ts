import {
  Controller,
  Injectable,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  UseGuards,
  Get,
  Query,
  Param,
  Put,
  Body
} from '@nestjs/common';
import { AuthGuard, RoleGuard } from 'src/modules/auth/guards';
import { DataResponse, PageableData } from 'src/kernel';
import { CurrentUser, Roles } from 'src/modules/auth';
import { UserDto } from 'src/modules/user/dtos';
import { OrderService } from '../services';
import { OrderDto } from '../dtos';
import { OrderSearchPayload, OrderUpdatePayload } from '../payloads';
import { UpdateOrderDeliveryAddressPayload } from '../payloads/update-order-delivery-address.payload';

@Injectable()
@Controller('orders')
export class OrderController {
  constructor(
    private readonly orderService: OrderService
  ) { }

  @Get('/search')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('admin', 'performer')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async orders(
    @Query() req: OrderSearchPayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<PageableData<OrderDto>>> {
    const data = await this.orderService.search(req, user);
    return DataResponse.ok(data);
  }

  @Get('/users/search')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async userOrders(
    @Query() req: OrderSearchPayload,
    @CurrentUser() user: any
  ): Promise<DataResponse<PageableData<OrderDto>>> {
    const data = await this.orderService.userSearch(req, user);
    return DataResponse.ok(data);
  }

  @Put('/:id/update')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async findOne(
    @Param('id') id: string,
    @Body() payload: OrderUpdatePayload
  ): Promise<DataResponse<any>> {
    const data = await this.orderService.update(id, payload);
    return DataResponse.ok(data);
  }

  @Get('/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async update(
    @Param('id') id: string
  ): Promise<DataResponse<OrderDto>> {
    const data = await this.orderService.getDetails(id);
    return DataResponse.ok(data);
  }

  @Put('/:id/update/delivery-address')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateShippingAddress(
    @Param('id') id: string,
    @Body() payload: UpdateOrderDeliveryAddressPayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.orderService.updateDeliveryAddress(id, payload, user);
    return DataResponse.ok(data);
  }
}
