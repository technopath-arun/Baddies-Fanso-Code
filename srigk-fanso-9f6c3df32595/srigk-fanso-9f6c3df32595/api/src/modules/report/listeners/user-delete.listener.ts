import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { UserDto } from 'src/modules/user/dtos';
import { DELETE_PERFORMER_CHANNEL } from 'src/modules/performer/constants';
import { DELETE_USER_CHANNEL } from 'src/modules/user/constants';
import { InjectModel } from '@nestjs/mongoose';
import { Report } from '../schemas';

const DELETE_PERFORMER_REPORT_TOPIC = 'DELETE_PERFORMER_REPORT_TOPIC';
const DELETE_USER_REPORT_TOPIC = 'DELETE_USER_REPORT_TOPIC';

@Injectable()
export class DeleteUserReactionListener {
  constructor(
    @InjectModel(Report.name) private readonly ReportModel: Model<Report>,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETE_PERFORMER_CHANNEL,
      DELETE_PERFORMER_REPORT_TOPIC,
      this.handleDeletePerformer.bind(this)
    );
    this.queueEventService.subscribe(
      DELETE_USER_CHANNEL,
      DELETE_USER_REPORT_TOPIC,
      this.handleDeleteUser.bind(this)
    );
  }

  private async handleDeletePerformer({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const performer = event.data as UserDto;
    await this.ReportModel.deleteMany({
      sourceId: performer._id
    });
    await this.ReportModel.deleteMany({
      performerId: performer._id
    });
  }

  private async handleDeleteUser({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const user = event.data as UserDto;
    await this.ReportModel.deleteMany({
      sourceId: user._id
    });
  }
}
