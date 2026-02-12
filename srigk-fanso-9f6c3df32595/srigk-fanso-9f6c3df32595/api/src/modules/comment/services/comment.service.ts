import { Injectable, Inject, forwardRef } from '@nestjs/common';
import {
  FilterQuery, Model, SortOrder
} from 'mongoose';
import {
  EntityNotFoundException, ForbiddenException, QueueMessageService, PageableData
} from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { ReactionService } from 'src/modules/reaction/services/reaction.service';
import { FeedService } from 'src/modules/feed/services';
import { MailerService } from 'src/modules/mailer';
import { VideoService } from 'src/modules/performer-assets/services';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { uniqBy } from 'lodash';
import {
  CommentCreatePayload, CommentEditPayload, CommentSearchRequestPayload
} from '../payloads';
import { UserDto } from '../../user/dtos';
import { CommentDto } from '../dtos/comment.dto';
import { UserService } from '../../user/services';
import { PerformerService } from '../../performer/services';
import { COMMENT_CHANNEL, OBJECT_TYPE } from '../contants';
import { Comment } from '../schemas/comment.schema';

@Injectable()
export class CommentService {
  constructor(
    @InjectModel(Comment.name) private readonly CommentModel: Model<Comment>,

    @Inject(forwardRef(() => VideoService))
    private readonly videoService: VideoService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => FeedService))
    private readonly feedService: FeedService,
    private readonly queueEventService: QueueMessageService,
    private readonly reactionService: ReactionService,
    private readonly mailerService: MailerService
  ) { }

  public async increaseComment(commentId: string | ObjectId, num = 1) {
    await this.CommentModel.updateOne({ _id: commentId }, { $inc: { totalReply: num } });
  }

  public async create(
    data: CommentCreatePayload,
    user: UserDto
  ): Promise<CommentDto> {
    const payload: Record<string, any> = { ...data };
    payload.createdBy = user._id;
    payload.createdAt = new Date();
    payload.updatedAt = new Date();

    let resp;
    let link = '#';
    // TODO - move to separate modules
    switch (payload.objectType) {
      case OBJECT_TYPE.FEED:
        resp = await this.feedService.findById(payload.objectId);
        payload.recipientId = resp.fromSourceId;
        link = `${process.env.USER_URL}/post/${payload.objectId}`;
        break;
      case OBJECT_TYPE.VIDEO:
        resp = await this.videoService.findById(payload.objectId);
        payload.recipientId = resp.performerId;
        link = `${process.env.USER_URL}/video/${payload.objectId}`;
        break;
      case OBJECT_TYPE.COMMENT:
        resp = await this.findById(payload.objectId);
        payload.recipientId = resp.recipientId;
        break;
      default:
        break;
    }

    const comment = await this.CommentModel.create(payload);
    const dto = CommentDto.fromModel(comment);
    await this.queueEventService.publish(
      COMMENT_CHANNEL,
      {
        channel: COMMENT_CHANNEL,
        eventName: EVENT.CREATED,
        data: dto
      }
    );
    const [performerInfo, userInfo, performer] = await Promise.all([
      this.performerService.findById(user._id),
      this.userService.findById(user._id),
      comment.recipientId && this.performerService.findById(comment.recipientId)
    ]);

    performer?.email && await this.mailerService.send({
      subject: 'New comment',
      to: performer?.email,
      data: {
        contentType: comment.objectType,
        userName: user?.name || user?.username,
        link
      },
      template: 'performer-comment-content'
    });

    dto.setCreator(userInfo || performerInfo);
    return dto;
  }

  public async findById(id): Promise<CommentDto> {
    const data = await this.CommentModel.findById(id);
    return CommentDto.fromModel(data);
  }

  public async update(
    id: string | ObjectId,
    payload: CommentEditPayload,
    user: UserDto
  ): Promise<any> {
    const comment = await this.CommentModel.findById(id);
    if (!comment) {
      throw new EntityNotFoundException();
    }
    const data = { ...payload };
    if (comment.createdBy.toString() !== user._id.toString()) {
      throw new ForbiddenException();
    }
    await this.CommentModel.updateOne({ _id: id }, data);
    return { updated: true };
  }

  public async delete(
    id: string | ObjectId,
    user: UserDto
  ) {
    const comment = await this.findById(id);
    if (!comment) {
      throw new EntityNotFoundException();
    }
    if (!user.isPerformer && (comment.createdBy.toString() !== user._id.toString())) {
      throw new ForbiddenException();
    }
    await this.CommentModel.deleteOne({ _id: id });
    await this.queueEventService.publish(
      COMMENT_CHANNEL,
      {
        channel: COMMENT_CHANNEL,
        eventName: EVENT.DELETED,
        data: comment
      }
    );
    return comment;
  }

  public async findByIds(ids: any[]): Promise<CommentDto[]> {
    if (!ids.length) return [];
    const items = await this.CommentModel
      .find({ _id: { $in: ids } })
      .lean();
    return items.map((item) => CommentDto.fromModel(item));
  }

  public async search(
    req: CommentSearchRequestPayload,
    user: UserDto
  ): Promise<PageableData<CommentDto>> {
    const query: FilterQuery<Comment> = {};
    if (req.objectId) {
      query.objectId = req.objectId;
    }
    const sort: Record<string, SortOrder> = {
      createdAt: -1
    };
    const [data, total] = await Promise.all([
      this.CommentModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.CommentModel.countDocuments(query)
    ]);
    if (!data.length) {
      return {
        data: [],
        total
      };
    }
    const commentIds = data.map((d) => d._id);
    const userIds = uniqBy(data, (item) => item.createdBy.toString()).map((d) => d.createdBy);
    const [users, performers, reactions] = await Promise.all([
      userIds.length ? this.userService.findByIds(userIds) : [],
      userIds.length ? this.performerService.findByIds(userIds) : [],
      user && commentIds.length ? this.reactionService.findByCreatedBy({ objectIds: commentIds, createdBy: user._id }) : []
    ]);

    const comments = data.map((comment) => {
      const dto = CommentDto.fromModel(comment);

      const performer = performers.find((p) => p._id.toString() === comment.createdBy.toString());
      const userComment = users.find((u) => u._id.toString() === comment.createdBy.toString());
      const liked = reactions.find((reaction) => reaction.objectId.toString() === comment._id.toString());
      dto.setCreator(performer || userComment);
      dto.setIsLiked(!!liked);
      dto.setIsAuth(user);

      return dto;
    });

    return {
      data: comments,
      total
    };
  }
}
