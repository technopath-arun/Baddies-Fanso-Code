import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { HttpException, Injectable, OnModuleInit } from '@nestjs/common';
import {
  EntityNotFoundException, QueueEvent, QueueMessageService, StringHelper
} from 'src/kernel';
import { createTransport } from 'nodemailer';
import { SettingService } from 'src/modules/settings';
import { render } from 'mustache';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { DBLoggerService } from 'src/modules/logger';
import { IMail } from '../interfaces';
import { EmailTemplateUpdatePayload } from '../payloads/email-template-update.payload';
import { EmailTemplate } from '../schemas/email-template.schema';
import { EmailTemplateDto } from '../dtos';

const TEMPLATE_DIR = join(process.env.TEMPLATE_DIR, 'emails');

const MAILER_CHANNEL = 'MAILER_CHANNEL';
@Injectable()
export class MailerService implements OnModuleInit {
  constructor(
    @InjectModel(EmailTemplate.name) private readonly EmailTemplateModel: Model<EmailTemplate>,

    private readonly queueMessageService: QueueMessageService,
    private readonly logger: DBLoggerService
  ) {}

  onModuleInit() {
    this.init();
  }

  private async init() {
    await this.queueMessageService.subscribe(MAILER_CHANNEL, 'SEND_MAIL', this.process.bind(this), {
      concurrency: parseInt(process.env.MAILER_CONCURRENCY, 10) || 2
    });
  }

  private async getTransport() {
    const smtp = SettingService.getValueByKey(SETTING_KEYS.SMTP_TRANSPORTER);
    if (!smtp || !smtp.host || !smtp.auth || !smtp.port || !smtp.auth.user || !smtp.auth.pass) {
      throw new HttpException('Invalid configuration!', 400);
    }
    smtp.port = parseInt(smtp.port, 10);
    smtp.tls = {
      rejectUnauthorized: false
    };
    return createTransport(smtp);
  }

  private async getTemplate(template = 'default', isLayout = false): Promise<string> {
    const layout = await this.EmailTemplateModel.findOne({
      key: isLayout ? `layouts/${template}` : template
    });
    if (layout) return layout.content;

    // eslint-disable-next-line no-param-reassign
    template = StringHelper.getFileName(template, true);

    if (template === 'blank') {
      return isLayout ? '[[BODY]]' : '';
    }

    const layoutFile = isLayout ? join(TEMPLATE_DIR, 'layouts', `${template}.html`) : join(TEMPLATE_DIR, `${template}.html`);
    if (!existsSync(layoutFile)) {
      return isLayout ? '[[BODY]]' : '';
    }

    return readFileSync(layoutFile, 'utf8');
  }

  private async process({ data: eventData }: QueueEvent<IMail>) {
    try {
      const transport = await this.getTransport();

      const { eventName } = eventData;
      if (!['send'].includes(eventName)) return;
      const { data } = eventData;
      let { html } = data;
      let layout = '[[BODY]]';
      let subject = '';
      if (!html && data.template) {
        // html = await this.getTemplate(data.template);
        const template = await this.EmailTemplateModel.findOne({
          key: {
            $in: [
              data.template,
              `${data.template}.html`
            ]
          }
        });
        if (!template) {
          html = '';
          layout = await this.getTemplate(data.layout, true);
        } else {
          html = template.content;
          subject = template.subject;
          layout = template.layout ? await this.getTemplate(template.layout, true) : '[[BODY]]';
        }
      }
      const settings = SettingService._settingCache;
      const body = html ? render(html, {
        ...data.data,
        settings
      }) : '';
      const siteName = SettingService.getValueByKey(SETTING_KEYS.SITE_NAME);
      const logoUrl = SettingService.getValueByKey(SETTING_KEYS.LOGO_URL);
      html = render(layout, {
        siteName: siteName || process.env.SITENAME || process.env.DOMAIN,
        logoUrl,
        subject: subject || data.subject
      }).replace('[[BODY]]', body);
      const senderConfig = SettingService.getValueByKey(SETTING_KEYS.SENDER_EMAIL);
      const senderEmail = senderConfig || process.env.SENDER_EMAIL;
      await transport.sendMail({
        from: senderEmail,
        to: Array.isArray(data.to) ? data.to.join(',') : data.to,
        cc: Array.isArray(data.cc) ? data.cc.join(',') : data.cc,
        bcc: Array.isArray(data.cc) ? data.cc.join(',') : data.cc,
        subject: subject || data.subject,
        html
      });
    } catch (e) {
      this.logger.error(e.stack || e, { context: 'send-mail' });
    }
  }

  public async send(data: IMail) {
    await this.queueMessageService.publish(MAILER_CHANNEL, {
      eventName: 'send',
      data
    });
  }

  public async verify() {
    try {
      const transport = await this.getTransport();
      const siteName = SettingService.getValueByKey(SETTING_KEYS.SITE_NAME) || process.env.DOMAIN;
      const senderEmail = SettingService.getValueByKey(SETTING_KEYS.SENDER_EMAIL) || process.env.SENDER_EMAIL;
      const adminEmail = SettingService.getValueByKey(SETTING_KEYS.ADMIN_EMAIL) || process.env.ADMIN_EMAIL;
      const resp = await transport.sendMail({
        from: senderEmail,
        to: adminEmail,
        subject: `Test email ${siteName}`,
        html: 'Hello, this is test email!'
      });
      return resp;
    } catch (e) {
      throw new HttpException(JSON.stringify(e?.stack), 422);
    }
  }

  public async getAllTemplates(): Promise<EmailTemplateDto[]> {
    const items = await this.EmailTemplateModel.find().lean();
    return items.map((item) => EmailTemplateDto.fromModel(item));
  }

  public async findOne(id: string | ObjectId): Promise<EmailTemplateDto> {
    const item = await this.EmailTemplateModel.findById(id);
    return EmailTemplateDto.fromModel(item);
  }

  public async updateTemplate(id: string, payload: EmailTemplateUpdatePayload): Promise<EmailTemplateDto> {
    const template = await this.EmailTemplateModel.findById(id);
    if (!template) throw new EntityNotFoundException();

    template.subject = payload.subject;
    template.content = payload.content;
    template.layout = payload.layout;
    await template.save();
    return EmailTemplateDto.fromModel(template);
  }
}
