import {
  Injectable,
  OnModuleInit
} from '@nestjs/common';
import { Model } from 'mongoose';
import {
  QueueMessageService,
  QueueService
} from 'src/kernel';
import { EVENT, STATUS } from 'src/kernel/constants';
import { InjectModel } from '@nestjs/mongoose';
import { DBLoggerService } from 'src/modules/logger';
import { Job } from 'bullmq';
import { FeedDto } from '../dtos';
import {
  PERFORMER_FEED_CHANNEL, SCHEDULE_FEED_AGENDA
} from '../constants';
import { Feed } from '../schemas';

/**
 * schedule time, need this flag to check in case
 */
const SCHEDULE_JOB_REPEAT_PATTERN = '*/10 * * * *'; // run job every 10m

@Injectable()
export class ScheduledFeedAgendaJob implements OnModuleInit {
  constructor(
    @InjectModel(Feed.name) private readonly FeedModel: Model<Feed>,
    private readonly queueEventService: QueueMessageService,
    private readonly queueService: QueueService,
    private readonly logger: DBLoggerService
  ) {
  }

  onModuleInit() {
    this.defineJobs();
  }

  private async addJobQueue() {
    await this.queueService.add(SCHEDULE_FEED_AGENDA, SCHEDULE_FEED_AGENDA, {
      jobOptions: {
        repeat: {
          pattern: SCHEDULE_JOB_REPEAT_PATTERN
        },
        jobId: SCHEDULE_FEED_AGENDA,
        removeOnComplete: true,
        removeOnFail: true
      },
      jobUnique: true
    });
  }

  private async defineJobs() {
    await this.addJobQueue();

    this.queueService.processWorker(SCHEDULE_FEED_AGENDA, this.scheduleFeed.bind(this));
  }

  private async scheduleFeed(job: Job) {
    try {
      // compare with the same pattern, because if we change repeat patter, there are 2 jobs will be created and executed.
      if (!this.queueService.isInActiveQueueJob(job)) return;
      const {
        repeat
      } = job.opts;
      if (repeat.jobId !== SCHEDULE_FEED_AGENDA || repeat?.pattern !== SCHEDULE_JOB_REPEAT_PATTERN) return;

      const feeds = await this.FeedModel.find({
        isSchedule: true,
        scheduleAt: { $lte: new Date() }
      }).lean();
      await feeds.reduce(async (lp, feed) => {
        await lp;
        const v = FeedDto.fromModel(feed);
        await this.FeedModel.updateOne(
          {
            _id: v._id
          },
          {
            isSchedule: false,
            status: STATUS.ACTIVE,
            updatedAt: new Date()
          }
        );
        const oldStatus = feed.status;
        return this.queueEventService.publish(
          PERFORMER_FEED_CHANNEL,
          {
            channel: PERFORMER_FEED_CHANNEL,
            eventName: EVENT.UPDATED,
            data: {
              ...v,
              status: STATUS.ACTIVE,
              oldStatus
            }
          }
        );
      }, Promise.resolve());
    } catch (e) {
      this.logger.error(e.stack || e, { context: 'schedule-feed.job' });
    }
  }
}
