import {
  Injectable,
  OnModuleInit
} from '@nestjs/common';
import { Model } from 'mongoose';
import {
  QueueMessageService,
  QueueService
} from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { InjectModel } from '@nestjs/mongoose';
import { DBLoggerService } from 'src/modules/logger';
import { Job } from 'bullmq';
import {
  SUBSCRIPTION_STATS_JOB, SUBSCRIPTION_STATUS, COUNT_SUBSCRIPTION_STATS_CHANNEL
} from '../constants';
import { Subscription } from '../schemas/subscription.schema';

/**
 * schedule time, need this flag to check in case
 */
const SCHEDULE_JOB_REPEAT_PATTERN = '* 1 * * *'; // run job every hour

@Injectable()
export class CountSubscriptionStatsJob implements OnModuleInit {
  constructor(
    @InjectModel(Subscription.name)
    private readonly SubscriptionModel: Model<Subscription>,
    private readonly queueEventService: QueueMessageService,
    private readonly queueService: QueueService,
    private readonly logger: DBLoggerService
  ) {
  }

  onModuleInit() {
    this.defineJobs();
  }

  private async addJobQueue() {
    await this.queueService.add(SUBSCRIPTION_STATS_JOB, SUBSCRIPTION_STATS_JOB, {
      jobOptions: {
        repeat: {
          pattern: SCHEDULE_JOB_REPEAT_PATTERN
        },
        jobId: SUBSCRIPTION_STATS_JOB,
        removeOnComplete: true,
        removeOnFail: true
      },
      jobUnique: true
    });
  }

  // TODO - this job is not good, should recheck and update me!!
  private async defineJobs() {
    await this.addJobQueue();
    this.queueService.processWorker(SUBSCRIPTION_STATS_JOB, this.handleJob.bind(this));
  }

  private async handleJob(job: Job) {
    try {
      // compare with the same pattern, because if we change repeat patter, there are 2 jobs will be created and executed.
      if (!this.queueService.isInActiveQueueJob(job)) return;
      const {
        repeat
      } = job.opts;
      if (repeat.jobId !== SUBSCRIPTION_STATS_JOB || repeat?.pattern !== SCHEDULE_JOB_REPEAT_PATTERN) return;

      // TODO - refactor me
      const subscriptions = await this.SubscriptionModel.find({
        status: SUBSCRIPTION_STATUS.DEACTIVATED
      }).lean().sort('createdAt');
      await subscriptions.reduce(async (lp, subscription) => {
        await lp;
        // TODO - check and update channel name
        await this.queueEventService.publish(COUNT_SUBSCRIPTION_STATS_CHANNEL, {
          eventName: EVENT.UPDATED,
          data: subscription
        });
      }, Promise.resolve());
    } catch (e) {
      this.logger.error(e.stack || e, { context: 'count-subscription-stats.job' });
    }
  }
}
