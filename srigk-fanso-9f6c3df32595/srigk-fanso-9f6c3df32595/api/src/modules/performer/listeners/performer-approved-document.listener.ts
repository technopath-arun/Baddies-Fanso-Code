import { Injectable, forwardRef, Inject } from '@nestjs/common';
import { QueueMessageService, QueueEvent } from 'src/kernel';
import { PERFORMER_APPROVED_DOCUMENT_CHANNEL } from 'src/modules/performer/constants';
import { EVENT } from 'src/kernel/constants';
import { MailerService } from 'src/modules/mailer/services';

const PERFORMER_STATUS_TOPIC = 'PERFORMER_STATUS_TOPIC';

@Injectable()
export class UpdatePerformerDocumentStatusListener {
  constructor(
    private readonly queueEventService: QueueMessageService,
    @Inject(forwardRef(() => MailerService))
    private readonly mailService: MailerService
  ) {
    this.queueEventService.subscribe(
      PERFORMER_APPROVED_DOCUMENT_CHANNEL,
      PERFORMER_STATUS_TOPIC,
      this.handleUpdateStatus.bind(this)
    );
  }

  public async handleUpdateStatus({ data: event }: QueueEvent<Record<string, any>>) {
    if (![EVENT.UPDATED].includes(event.eventName)) {
      return;
    }
    const {
      oldVerifiedDocument, verifiedDocument, email, name
    } = event.data;
    if (oldVerifiedDocument) {
      return;
    }
    if (email && verifiedDocument) {
      await this.mailService.send({
        subject: 'Account approval',
        to: email,
        data: { name, link: process.env.USER_URL },
        template: 'approved-performer-account'
      });
    }
  }
}
