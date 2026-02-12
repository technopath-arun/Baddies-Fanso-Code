import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import {
  PageableData, EntityNotFoundException,
  QueueMessageService
} from 'src/kernel';
import { uniq } from 'lodash';
import { UserDto } from 'src/modules/user/dtos';
import { UserService } from 'src/modules/user/services';
import { MailerService } from 'src/modules/mailer';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { EVENT } from 'src/kernel/constants';
import {
  FollowSearchRequestPayload
} from '../payloads';
import { FollowDto } from '../dtos/follow.dto';
import { PerformerService } from '../../performer/services';
import { Follow } from '../schemas';
import { FOLLOW_CHANNEL } from '../constants';

@Injectable()
export class FollowService {
  constructor(
    @InjectModel(Follow.name) private readonly FollowModel: Model<Follow>,

    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly mailerService: MailerService,
    private readonly queueEventService: QueueMessageService
  ) { }

  // TODO - this function should be optimized
  public async findByFollowerId(followerId: string | ObjectId, options?: {
    followingIds?: Array<string | ObjectId>
  }): Promise<FollowDto[]> {
    const { followingIds } = options || {};
    const query: FilterQuery<Follow> = {
      followerId
    };

    if (followingIds) {
      query.followingId = {
        $in: followingIds
      };
    }

    const items = await this.FollowModel.find(query).lean();
    return items.map((item) => FollowDto.fromModel(item));
  }

  public async findByFollowingId(followingId: string | ObjectId): Promise<FollowDto[]> {
    const items = await this.FollowModel.find({ followingId }).lean();
    return items.map((item) => FollowDto.fromModel(item));
  }

  public async getFollowing(followerId: string | ObjectId, followingId: string | ObjectId): Promise<FollowDto> {
    const item = await this.FollowModel.findOne({ followerId, followingId }).lean();
    return FollowDto.fromModel(item);
  }

  public async create(
    followingId: string,
    user: UserDto
  ): Promise<FollowDto> {
    let follow = await this.FollowModel.findOne({
      followerId: user._id,
      followingId
    });
    if (follow) {
      return FollowDto.fromModel(follow);
    }

    follow = await this.FollowModel.create({
      followerId: user._id,
      followingId,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    // TODO - should fire event and handle separately
    const [performer] = await Promise.all([
      this.performerService.findById(follow.followingId),
      this.performerService.increaseFollowers(followingId, 1),
      this.userService.increaseStats(user._id, { 'stats.following': 1 })
    ]);

    performer?.email && await this.mailerService.send({
      subject: 'User follow/unfollow',
      to: performer?.email,
      data: {
        userName: user?.name || user?.username,
        action: 'followed'
      },
      template: 'performer-follow'
    });

    // notify subscription
    await this.queueEventService.publish(FOLLOW_CHANNEL, {
      eventName: EVENT.CREATED,
      data: FollowDto.fromModel(follow)
    });
    return FollowDto.fromModel(follow);
  }

  public async remove(followingId: string, user: UserDto) {
    const follow = await this.FollowModel.findOne({
      followerId: user._id,
      followingId
    });
    if (!follow) {
      throw new EntityNotFoundException();
    }

    await this.FollowModel.deleteOne({ _id: follow._id });

    // TODO - fire event and handle
    const [performer] = await Promise.all([
      this.performerService.findById(follow.followingId),
      this.performerService.increaseFollowers(followingId, -1),
      this.userService.increaseStats(user._id, { 'stats.following': -1 })
    ]);

    performer?.email && await this.mailerService.send({
      subject: 'User follow/unfollow',
      to: performer?.email,
      data: {
        userName: user?.name || user?.username,
        action: 'unfollowed'
      },
      template: 'performer-follow'
    });
    // notify subscription
    await this.queueEventService.publish(FOLLOW_CHANNEL, {
      eventName: EVENT.DELETED,
      data: FollowDto.fromModel(follow)
    });
    return true;
  }

  public async search(req: FollowSearchRequestPayload): Promise<PageableData<FollowDto>> {
    const query: FilterQuery<Follow> = {};
    if (req.followerId) {
      query.followerId = req.followerId;
    }
    if (req.followingId) {
      query.followingId = req.followingId;
    }
    const sort: Record<string, SortOrder> = {
      createdAt: -1
    };
    const [data, total] = await Promise.all([
      this.FollowModel
        .find(query)
        .sort(sort)
        .lean()
        .limit(req.limit)
        .skip(req.offset),
      this.FollowModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const followerIds = uniq(data.map((d) => d.followerId));
    const followingIds = uniq(data.map((d) => d.followingId));
    const [users, performers] = await Promise.all([
      followerIds.length ? this.userService.findByIds(followerIds) : [],
      followingIds.length ? this.performerService.findByIds(followingIds) : []

    ]);
    const follows = data.map((d) => {
      const follow = FollowDto.fromModel(d);
      const followerInfo = users.find(
        (p) => `${p._id}` === `${follow.followerId}`
      );
      const followingInfo = performers.find(
        (p) => `${p._id}` === `${follow.followingId}`
      );

      follow.setFollower(followerInfo);
      follow.setFollowing(followingInfo);

      return follow;
    });
    return {
      data: follows,
      total
    };
  }
}
