import { Injectable } from '@nestjs/common';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { Model } from 'mongoose';
import { EVENT } from 'src/kernel/constants';
import { DELETED_ASSETS_CHANNEL } from 'src/modules/performer-assets/constants';
import { InjectModel } from '@nestjs/mongoose';
import { Report } from '../schemas';

const DELETE_ASSETS_REPORT_TOPIC = 'DELETE_ASSETS_REPORT_TOPIC';

@Injectable()
export class DeleteAssetsListener {
  constructor(
    @InjectModel(Report.name) private readonly ReportModel: Model<Report>,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      DELETED_ASSETS_CHANNEL,
      DELETE_ASSETS_REPORT_TOPIC,
      this.handleDeleteData.bind(this)
    );
  }

  private async handleDeleteData({ data: event }: QueueEvent<Record<string, any>>): Promise<void> {
    if (event.eventName !== EVENT.DELETED) return;
    const { _id } = event.data;
    await this.ReportModel.deleteMany({
      targetId: _id
    });
  }
}
