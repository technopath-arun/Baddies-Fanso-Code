import { Injectable, forwardRef, Inject } from '@nestjs/common';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import { PerformerService } from 'src/modules/performer/services';
import { MailerService } from 'src/modules/mailer';
import { PayoutRequestDto } from '../dtos/payout-request.dto';
import {
  PAYOUT_REQUEST_CHANEL,
  SOURCE_TYPE,
  STATUSES
} from '../constants';

const PAYOUT_REQUEST_UPDATE = 'PAYOUT_REQUEST_UPDATE';

@Injectable()
export class UpdatePayoutRequestListener {
  constructor(
    @Inject(forwardRef(() => QueueMessageService))
    private readonly queueEventService: QueueMessageService,
    @Inject(forwardRef(() => MailerService))
    private readonly mailService: MailerService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService
  ) {
    this.queueEventService.subscribe(
      PAYOUT_REQUEST_CHANEL,
      PAYOUT_REQUEST_UPDATE,
      this.handler.bind(this)
    );
  }

  async handler({ data: event }: QueueEvent<Record<string, any>>) {
    const request = event.data.request as PayoutRequestDto;
    const { source } = request;
    if (source === SOURCE_TYPE.PERFORMER) {
      await this.handlePerformer(request, event.data.oldStatus);
    }
  }

  private async handlePerformer(request, oldStatus) {
    const {
      status, sourceId, requestTokens
    } = request;
    const sourceInfo = await this.performerService.findById(sourceId);
    if (!sourceInfo) {
      return;
    }
    if (status === STATUSES.DONE && oldStatus === STATUSES.PENDING) {
      await this.performerService.increaseBalance(sourceId, -requestTokens);
    }

    if (sourceInfo.email) {
      await this.mailService.send({
        subject: 'Update payout request',
        to: sourceInfo.email,
        data: { request },
        template: 'payout-request-status'
      });
    }
  }
}
