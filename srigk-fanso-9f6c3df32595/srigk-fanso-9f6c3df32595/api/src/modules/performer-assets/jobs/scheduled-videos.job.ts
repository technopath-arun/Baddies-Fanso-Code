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
import { VideoDto } from '../dtos';
import { VIDEO_STATUS } from '../constants';
import { Video } from '../schemas';

export const PERFORMER_COUNT_VIDEO_CHANNEL = 'PERFORMER_COUNT_VIDEO_CHANNEL';
const SCHEDULE_VIDEO_AGENDA = 'SCHEDULE_VIDEO_AGENDA';

/**
 * schedule time, need this flag to check in case
 */
const SCHEDULE_JOB_REPEAT_PATTERN = '*/5 * * * *'; // run job every 5m

@Injectable()
export class ScheduleVideosAgendaJob implements OnModuleInit {
  constructor(
    @InjectModel(Video.name) private readonly PerformerVideoModel: Model<Video>,
    private readonly queueEventService: QueueMessageService,
    private readonly queueService: QueueService,
    private readonly logger: DBLoggerService
  ) {
  }

  onModuleInit() {
    this.defineJobs();
  }

  private async addJobQueue() {
    await this.queueService.add(SCHEDULE_VIDEO_AGENDA, SCHEDULE_VIDEO_AGENDA, {
      jobOptions: {
        repeat: {
          pattern: SCHEDULE_JOB_REPEAT_PATTERN
        },
        jobId: SCHEDULE_VIDEO_AGENDA,
        removeOnComplete: true,
        removeOnFail: true
      },
      jobUnique: true
    });
  }

  private async defineJobs() {
    await this.addJobQueue();
    this.queueService.processWorker(SCHEDULE_VIDEO_AGENDA, this.handlerSchedule.bind(this));
  }

  private async handlerSchedule(job: Job) {
    try {
      // compare with the same pattern, because if we change repeat patter, there are 2 jobs will be created and executed.
      if (!this.queueService.isInActiveQueueJob(job)) return;
      const {
        repeat
      } = job.opts;
      if (repeat.jobId !== SCHEDULE_VIDEO_AGENDA || repeat?.pattern !== SCHEDULE_JOB_REPEAT_PATTERN) return;

      const videos = await this.PerformerVideoModel.find({
        isSchedule: true,
        scheduledAt: { $lte: new Date() }
      }).lean();
      await videos.reduce(async (lp, video) => {
        await lp;
        const v = VideoDto.fromModel(video);
        await this.PerformerVideoModel.updateOne(
          {
            _id: v._id
          },
          {
            isSchedule: false,
            status: VIDEO_STATUS.ACTIVE,
            updatedAt: new Date()
          }
        );
        const oldStatus = video.status;
        await this.queueEventService.publish(
          // TODO - rename channel name
          PERFORMER_COUNT_VIDEO_CHANNEL,
          {
            eventName: EVENT.UPDATED,
            data: {
              ...v,
              oldStatus
            }
          }
        );
      }, Promise.resolve());
    } catch (e) {
      this.logger.error(e.stack || e, { context: 'scheduled-videos.job' });
    }
  }
}
