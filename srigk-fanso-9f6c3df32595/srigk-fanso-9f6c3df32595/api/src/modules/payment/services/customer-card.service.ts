import {
  Injectable, Inject, forwardRef
} from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { UserDto } from 'src/modules/user/dtos';
import { SettingService } from 'src/modules/settings';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { EntityNotFoundException, PageableData } from 'src/kernel';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { StripeService } from './stripe.service';
import { PaymentCard, PaymentCustomer } from '../schemas';
import { PaymentCardDto, PaymentCustomerDto } from '../dtos';
import { PaymentCardSearchPayload } from '../payloads';

@Injectable()
export class CustomerCardService {
  constructor(
    @InjectModel(PaymentCustomer.name) private readonly PaymentCustomerModel: Model<PaymentCustomer>,
    @InjectModel(PaymentCard.name) private readonly PaymentCardModel: Model<PaymentCard>,

    @Inject(forwardRef(() => StripeService))
    private readonly stripeService: StripeService
  ) { }

  public async findOneCustomer(payload: {
    source?: string;
    sourceId: ObjectId;
    paymentGateway?: string;
    isProduction?: boolean
  }): Promise<PaymentCustomerDto> {
    const {
      sourceId,
      paymentGateway = 'stripe',
      isProduction = false
    } = payload;
    const query: FilterQuery<PaymentCustomer> = {
      sourceId,
      paymentGateway,
      isProduction
    };

    const item = await this.PaymentCustomerModel.findOne(query);
    return PaymentCustomerDto.fromModel(item);
  }

  public async createCustomer(payload: FilterQuery<PaymentCustomer>): Promise<PaymentCustomerDto> {
    const model = await this.PaymentCustomerModel.create(payload);
    return PaymentCustomerDto.fromModel(model);
  }

  public async findOneCard(query: FilterQuery<PaymentCard>): Promise<PaymentCardDto> {
    const item = await this.PaymentCardModel.findOne(query);
    return PaymentCardDto.fromModel(item);
  }

  // public async updateOneCard(query: any, payload: any) {
  //   await this.PaymentCardModel.updateOne(query, payload);
  // }

  // public retrieveCard(query: any) {
  //   return this.PaymentCardModel.findOne(query);
  // }

  public async createCard(payload: FilterQuery<PaymentCard>): Promise<PaymentCardDto> {
    const item = await this.PaymentCardModel.create(payload);
    return PaymentCardDto.fromModel(item);
  }

  public async deleteCard(id: string, user: UserDto): Promise<{ deleted: boolean }> {
    const card = await this.PaymentCardModel.findById(id);
    if (card.paymentGateway === 'stripe') {
      await this.stripeService.removeCard(user, card.token);
    }
    if (!card) throw new EntityNotFoundException();
    await this.PaymentCardModel.deleteOne({ _id: card._id });
    return { deleted: true };
  }

  public async findCards(req: PaymentCardSearchPayload, user: UserDto): Promise<PageableData<PaymentCardDto>> {
    const query: FilterQuery<PaymentCard> = {
      sourceId: user._id
    };
    if (req.paymentGateway) {
      query.paymentGateway = req.paymentGateway;
    }
    if (req.paymentGateway === 'stripe') {
      const stripeSecretKey = SettingService.getValueByKey(SETTING_KEYS.STRIPE_SECRET_KEY);
      query.isProduction = stripeSecretKey.includes('live');
    }
    const sort: Record<string, SortOrder> = {
      [req.sortBy || 'updatedAt']: req.sort || -1
    };
    const [data, total] = await Promise.all([
      this.PaymentCardModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PaymentCardModel.countDocuments(query)
    ]);
    return {
      data: data.map((model) => PaymentCardDto.fromModel(model)),
      total
    };
  }
}
