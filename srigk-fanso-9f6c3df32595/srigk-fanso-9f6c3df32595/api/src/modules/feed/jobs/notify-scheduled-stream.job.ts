import {
  Injectable, Inject, forwardRef,
  OnModuleInit
} from '@nestjs/common';
import { Model } from 'mongoose';
import {
  QueueService
} from 'src/kernel';
import { MailerService } from 'src/modules/mailer';
import { UserService } from 'src/modules/user/services';
import { FollowService } from 'src/modules/follow/services/follow.service';
import { PerformerService } from 'src/modules/performer/services';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { uniq } from 'lodash';
import moment = require('moment');
import { InjectModel } from '@nestjs/mongoose';
import { DBLoggerService } from 'src/modules/logger';
import { Job } from 'bullmq';
import {
  SCHEDULED_STREAM_NOTIFICATION_AGENDA
} from '../constants';
import { ScheduledStreamNotification } from '../schemas';

/**
 * schedule time, need this flag to check in case
 */
const SCHEDULE_JOB_REPEAT_PATTERN = '*/10 * * * *'; // run job every 10m

@Injectable()
export class ScheduledStreamNofificationAgendaJob implements OnModuleInit {
  constructor(
    @InjectModel(ScheduledStreamNotification.name)
    private readonly ScheduledStreamNotificationModel: Model<ScheduledStreamNotification>,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    @Inject(forwardRef(() => FollowService))
    private readonly followService: FollowService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly mailerService: MailerService,
    private readonly queueService: QueueService,
    private readonly logger: DBLoggerService
  ) {
  }

  onModuleInit() {
    this.defineJobs();
  }

  private async addJobQueue() {
    await this.queueService.add(SCHEDULED_STREAM_NOTIFICATION_AGENDA, SCHEDULED_STREAM_NOTIFICATION_AGENDA, {
      jobOptions: {
        repeat: {
          pattern: SCHEDULE_JOB_REPEAT_PATTERN
        },
        jobId: SCHEDULED_STREAM_NOTIFICATION_AGENDA,
        removeOnComplete: true,
        removeOnFail: true
      },
      jobUnique: true
    });
  }

  private async defineJobs() {
    await this.addJobQueue();

    this.queueService.processWorker(SCHEDULED_STREAM_NOTIFICATION_AGENDA, this.handleMailer.bind(this));
  }

  private async handleMailer(job: Job) {
    try {
      // compare with the same pattern, because if we change repeat patter, there are 2 jobs will be created and executed.
      if (!this.queueService.isInActiveQueueJob(job)) return;
      const {
        repeat
      } = job.opts;
      if (repeat.jobId !== SCHEDULED_STREAM_NOTIFICATION_AGENDA || repeat?.pattern !== SCHEDULE_JOB_REPEAT_PATTERN) return;

      const notifications = await this.ScheduledStreamNotificationModel.find({
        notified: false,
        scheduledAt: {
          $gte: moment().startOf('day').toDate(),
          $lte: moment().add(1, 'day').endOf('day').toDate()
        }
      });
      const performerIds = uniq(notifications.map((s) => `${s.performerId}`));
      if (!performerIds.length) return;
      const performers = await this.performerService.findByIds(performerIds);
      await notifications.reduce(async (lp, notification) => {
        await lp;
        const [subs, follows] = await Promise.all([
          this.subscriptionService.findSubscriptionList({
            performerId: notification.performerId
          }),
          this.followService.findByFollowingId(notification.performerId)
        ]);
        const suids = subs.map((s) => `${s.userId}`);
        const fuids = follows.map((s) => `${s.followerId}`);
        if (!suids.length && !fuids.length) return Promise.resolve();
        const users = await this.userService.findByIds(uniq([...suids, ...fuids]));
        const performer = performers.find((s) => `${s._id}` === `${notification.performerId}`);
        // notify to performer
        performer?.email && await this.mailerService.send({
          subject: 'Scheduled stream notification',
          to: performer.email,
          data: {
            performerName: performer?.name || performer?.username || `${performer?.firstName} ${performer?.lastName}`,
            scheduledAt: `${moment(notification.scheduledAt).utc().format('lll')} UTC`
          },
          template: 'performer-scheduled-streaming-notification'
        });
        // notify to users
        await users.reduce(async (cb, user) => {
          await cb;
          user?.email && await this.mailerService.send({
            subject: 'Scheduled stream notification',
            to: user.email,
            data: {
              performerName: performer?.name || performer?.username || `${performer?.firstName} ${performer?.lastName}`,
              userName: user?.name || user?.username || `${user?.firstName || 'there'}`,
              scheduledAt: `${moment(notification.scheduledAt).utc().format('lll')} UTC`,
              link: `${process.env.USER_URL}/streaming/${performer?.username || performer?._id}`
            },
            template: 'scheduled-streaming-notification'
          });
        }, Promise.resolve());
        // email
        notification.set('notified', true);
        notification.set('updatedAt', new Date());
        await notification.save();
        return Promise.resolve();
      }, Promise.resolve());
    } catch (e) {
      this.logger.error(e.stack || e, { context: 'notify-scheduled-stream.job' });
    }
  }
}
