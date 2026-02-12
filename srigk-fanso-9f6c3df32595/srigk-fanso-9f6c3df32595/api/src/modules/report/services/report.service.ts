import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { PageableData, EntityNotFoundException } from 'src/kernel';
import { SettingService } from 'src/modules/settings';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { MailerService } from 'src/modules/mailer';
import { FeedService } from 'src/modules/feed/services';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import {
  ReportSearchRequestPayload, ReportCreatePayload
} from '../payloads';
import { UserDto } from '../../user/dtos';
import { ReportDto } from '../dtos/report.dto';
import { UserService } from '../../user/services';
import { PerformerService } from '../../performer/services';
import { Report } from '../schemas';

@Injectable()
export class ReportService {
  constructor(
    @InjectModel(Report.name) private readonly ReportModel: Model<Report>,
    @Inject(forwardRef(() => FeedService))
    private readonly feedService: FeedService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => MailerService))
    private readonly mailService: MailerService

  ) { }

  public async create(
    payload: ReportCreatePayload,
    user: UserDto
  ): Promise<ReportDto> {
    const existReport = await this.ReportModel.findOne({
      targetId: payload.targetId,
      sourceId: user._id
    });
    if (existReport) {
      existReport.description = payload.description;
      await existReport.save();
      return ReportDto.fromModel(existReport);
    }
    const data: FilterQuery<Report> = { ...payload };
    data.sourceId = user._id;
    data.source = user.isPerformer ? 'performer' : 'user';
    data.createdAt = new Date();
    data.updatedAt = new Date();
    const newreport = await this.ReportModel.create(data);

    // TODO - create listener for this
    const adminEmail = SettingService.getValueByKey(SETTING_KEYS.ADMIN_EMAIL);
    const feed = await this.feedService.findById(newreport.targetId);
    const performer = feed && await this.performerService.findById(feed.fromSourceId);
    await Promise.all([
      adminEmail && this.mailService.send({
        subject: 'New reportion',
        to: adminEmail,
        data: {
          userName: user?.name || user?.username,
          link: `${process.env.USER_URL}/post/${newreport.targetId}`,
          title: newreport.title,
          description: newreport.description
        },
        template: 'admin-report'
      }),
      performer?.email && await this.mailService.send({
        subject: 'New reportion',
        to: performer?.email,
        data: {
          userName: user?.name || user?.username,
          link: `${process.env.USER_URL}/post/${newreport.targetId}`,
          title: newreport.title,
          description: newreport.description
        },
        template: 'performer-report'
      })
    ]);
    return ReportDto.fromModel(newreport);
  }

  public async remove(id: string | ObjectId) {
    const report = await this.ReportModel.findById(id);
    if (!report) {
      throw new EntityNotFoundException();
    }
    await this.ReportModel.deleteOne({ _id: report._id });
    return { deleted: true };
  }

  public async search(
    req: ReportSearchRequestPayload
  ): Promise<PageableData<ReportDto>> {
    const query: FilterQuery<Report> = {};
    if (req.targetId) {
      query.targetId = req.targetId;
    }
    if (req.sourceId) {
      query.sourceId = req.sourceId;
    }
    if (req.performerId) {
      query.performerId = req.performerId;
    }
    if (req.target) {
      query.target = req.target;
    }
    if (req.source) {
      query.source = req.source;
    }
    const sort: Record<string, SortOrder> = {
      createdAt: -1
    };
    const [data, total] = await Promise.all([
      this.ReportModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.ReportModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const userIds = data.map((d) => d.sourceId);
    const performerIds = data.map((d) => d.performerId);
    const [users, performers] = await Promise.all([
      userIds.length ? this.userService.findByIds(userIds) : [],
      performerIds.length ? this.performerService.findByIds(performerIds.concat(userIds)) : []
    ]);

    const reports = data.map((d) => {
      const report = ReportDto.fromModel(d);
      const user = users.find((u) => `${u?._id}` === `${report?.sourceId}`) || performers.find((p) => `${p?._id}` === `${report?.sourceId}`);
      const performer = performers.find((p) => `${p?._id}` === `${report?.performerId}`);

      report.setSourceInfo(user);
      report.setPerformerInfo(performer);
      return report;
    });
    return {
      data: reports,
      total
    };
  }
}
