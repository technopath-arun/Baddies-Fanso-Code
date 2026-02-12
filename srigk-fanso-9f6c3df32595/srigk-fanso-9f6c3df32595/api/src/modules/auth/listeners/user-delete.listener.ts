import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { DELETE_USER_CHANNEL } from 'src/modules/user/constants';
import { DELETE_PERFORMER_CHANNEL } from 'src/modules/performer/constants';
import { PerformerDto } from 'src/modules/performer/dtos';
import { InjectModel } from '@nestjs/mongoose';
import {
  Auth,
  Forgot,
  OAuthLogin,
  Verification
} from '../schemas';

const DELETE_USER_AUTH_TOPIC = 'DELETE_USER_AUTH_TOPIC';
const DELETE_PERFORMER_AUTH_TOPIC = 'DELETE_PERFORMER_AUTH_TOPIC';

@Injectable()
export class DeleteUserListener {
  constructor(
    @InjectModel(Verification.name) private readonly VerificationModel: Model<Verification>,
    @InjectModel(Auth.name) private readonly AuthModel: Model<Auth>,
    @InjectModel(Forgot.name) private readonly ForgotModel: Model<Forgot>,
    @InjectModel(OAuthLogin.name) private readonly OAuthLoginModel: Model<OAuthLogin>,

    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETE_USER_CHANNEL,
      DELETE_USER_AUTH_TOPIC,
      this.handleDeleteUser.bind(this)
    );
    this.queueEventService.subscribe(
      DELETE_PERFORMER_CHANNEL,
      DELETE_PERFORMER_AUTH_TOPIC,
      this.handleDeleteUser.bind(this)
    );
  }

  private async handleDeleteUser({ data: eventData }: QueueEvent<PerformerDto>): Promise<void> {
    const { eventName } = eventData;
    if (eventName !== EVENT.DELETED) return;
    const user: PerformerDto = eventData.data;
    await Promise.all([
      this.AuthModel.deleteMany({
        sourceId: user._id
      }),
      this.VerificationModel.deleteMany({
        sourceId: user._id
      }),
      this.OAuthLoginModel.deleteMany({
        sourceId: user._id
      }),
      this.ForgotModel.deleteMany({
        sourceId: user._id
      })
    ]);
  }
}
