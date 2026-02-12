import {
  Injectable, Inject, forwardRef, HttpException
} from '@nestjs/common';
import { Model } from 'mongoose';
import {
  QueueMessageService,
  QueueEvent,
  EntityNotFoundException,
  ForbiddenException,
  StringHelper,
  getConfig
} from 'src/kernel';
import { FileDto } from 'src/modules/file';
import { FileService, FILE_EVENT } from 'src/modules/file/services';
import { ReactionService } from 'src/modules/reaction/services/reaction.service';
import { PerformerService } from 'src/modules/performer/services';
import { merge } from 'lodash';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { TokenTransactionService } from 'src/modules/token-transaction/services';
import { EVENT } from 'src/kernel/constants';
import { REF_TYPE } from 'src/modules/file/constants';
import { PerformerDto } from 'src/modules/performer/dtos';
import { UserDto } from 'src/modules/user/dtos';
import { isObjectId } from 'src/kernel/helpers/string.helper';
import { REACTION } from 'src/modules/reaction/constants';
import * as moment from 'moment';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { PerformerBlockService } from 'src/modules/block/services';
import { VideoUpdatePayload } from '../payloads';
import { VideoDto } from '../dtos';
import { DELETED_ASSETS_CHANNEL, VIDEO_STATUS } from '../constants';
import { VideoCreatePayload } from '../payloads/video-create.payload';
import { Video } from '../schemas';

export const PERFORMER_VIDEO_CHANNEL = 'PERFORMER_VIDEO_CHANNEL';
export const CONVERT_VIDEO_CHANNEL = 'CONVERT_VIDEO_CHANNEL';
export const CONVERT_TEASER_CHANNEL = 'CONVERT_TEASER_CHANNEL';
export const PERFORMER_COUNT_VIDEO_CHANNEL = 'PERFORMER_COUNT_VIDEO_CHANNEL';
const FILE_PROCESSED_TOPIC = 'FILE_PROCESSED';
const TEASER_PROCESSED_TOPIC = 'TEASER_PROCESSED_TOPIC';
@Injectable()
export class VideoService {
  constructor(
    @InjectModel(Video.name)
    private readonly PerformerVideoModel: Model<Video>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => ReactionService))
    private readonly reactionService: ReactionService,
    @Inject(forwardRef(() => TokenTransactionService))
    private readonly tokenTransactionService: TokenTransactionService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    private readonly queueEventService: QueueMessageService,
    private readonly fileService: FileService,
    private readonly performerBlockService: PerformerBlockService
  ) {
    this.queueEventService.subscribe(
      CONVERT_TEASER_CHANNEL,
      TEASER_PROCESSED_TOPIC,
      this.handleTeaserProcessed.bind(this)
    );
    this.queueEventService.subscribe(
      CONVERT_VIDEO_CHANNEL,
      FILE_PROCESSED_TOPIC,
      this.handleFileProcessed.bind(this)
    );
  }

  public async findById(id: string | ObjectId): Promise<VideoDto> {
    const video = await this.PerformerVideoModel.findById(id);
    return VideoDto.fromModel(video);
  }

  public async findByIds(ids: string[] | ObjectId[]): Promise<VideoDto[]> {
    if (!ids.length) return [];
    const videos = await this.PerformerVideoModel.find({ _id: { $in: ids } });
    return videos.map((model) => VideoDto.fromModel(model));
  }

  public async findAllByPerformerId(performerId: string | ObjectId, options: {
    limit: number;
    offset: number;
    sortBy?: string;
  }): Promise<VideoDto[]> {
    const {
      limit,
      offset,
      sortBy = 'createdAt'
    } = options;
    const models = await this.PerformerVideoModel.find({ performerId }).limit(limit).skip(offset).sort({
      [sortBy]: 'asc'
    });
    return models.map((model) => VideoDto.fromModel(model));
  }

  public async handleTeaserProcessed({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName, data } = event;
    if (eventName !== FILE_EVENT.VIDEO_PROCESSED) {
      return;
    }
    const { videoId } = data.meta;
    const [video] = await Promise.all([
      this.PerformerVideoModel.findById(videoId)
    ]);
    if (!video) {
      await this.fileService.remove(data.fileId);
      // TODO - delete file?
      return;
    }
    video.teaserProcessing = false;
    await video.save();
  }

  public async handleFileProcessed({ data: event }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (eventName !== FILE_EVENT.VIDEO_PROCESSED) {
      return;
    }
    const { videoId } = event.data.meta;
    const [video, file] = await Promise.all([
      this.PerformerVideoModel.findById(videoId),
      this.fileService.findById(event.data.fileId)
    ]);
    if (!video) {
      // TODO - delete file?
      await this.fileService.remove(event.data.fileId);
      return;
    }

    const oldStatus = video.status;
    video.processing = false;
    if (file.status === 'error') {
      video.status = VIDEO_STATUS.FILE_ERROR;
    }
    await video.save();

    // update new status?
    await this.queueEventService.publish(
      PERFORMER_COUNT_VIDEO_CHANNEL, // TODO - rename channel name
      {
        eventName: EVENT.UPDATED,
        data: {
          ...VideoDto.fromModel(video),
          oldStatus
        }
      }
    );
  }

  public async validateVideo(video: FileDto, user: UserDto): Promise<any> {
    if (!video.isVideo()) {
      await this.fileService.remove(video._id);
    }
    await this.fileService.queueProcessVideo(video._id, user, {
      size: '65x65',
      count: 1
    });
    return true;
  }

  public async validateTeaser(teaser: FileDto, user: UserDto): Promise<any> {
    if (!teaser.isVideo()) {
      await this.fileService.remove(teaser._id);
    }
    await this.fileService.queueProcessVideo(teaser._id, user, {
      size: '65x65',
      count: 1
    });
    return true;
  }

  public async validateThumbnail(thumbnail: FileDto, user: UserDto): Promise<any> {
    if (!thumbnail.isImage()) {
      await this.fileService.remove(thumbnail._id);
    }
    await this.fileService.queueProcessPhoto(thumbnail._id, user, {
      thumbnailSize: getConfig('image').blurThumbnail
    });
    return true;
  }

  public async create(
    video: FileDto,
    teaser: FileDto,
    thumbnail: FileDto,
    payload: VideoCreatePayload,
    creator: UserDto
  ): Promise<VideoDto> {
    if (!payload.performerId) throw new HttpException('Missing performer Id', 422);
    let valid = true;
    if (!video) valid = false;

    if (!valid && thumbnail) {
      await this.fileService.remove(thumbnail._id);
    }

    if (!valid && teaser) {
      await this.fileService.remove(teaser._id);
    }

    if (thumbnail && !thumbnail.isImage()) {
      await this.fileService.remove(thumbnail._id);
    }

    if (video && !video.mimeType.toLowerCase().includes('video')) {
      await this.fileService.remove(video._id);
    }

    if (teaser && !teaser.mimeType.toLowerCase().includes('video')) {
      await this.fileService.remove(teaser._id);
    }

    if (!valid) {
      throw new HttpException('Invalid file format', 400);
    }
    const performer = await this.performerService.findById(payload.performerId);
    const model = new this.PerformerVideoModel(payload);
    model.fileId = video._id;
    model.thumbnailId = thumbnail ? thumbnail._id : null;
    if (teaser) {
      model.teaserId = teaser._id;
      model.teaserProcessing = true;
    }
    model.processing = true;
    model.slug = StringHelper.createAlias(payload.title);
    const slugCheck = await this.PerformerVideoModel.countDocuments({
      slug: model.slug
    });
    if (slugCheck) {
      model.slug = `${model.slug}-${new Date().getTime()}`;
    }
    creator && model.set('createdBy', creator._id);
    model.createdAt = new Date();
    model.updatedAt = new Date();
    await model.save();
    await Promise.all([
      model.thumbnailId && this.fileService.addRef(model.thumbnailId, {
        itemId: model._id,
        itemType: REF_TYPE.VIDEO
      }),
      model.teaserId && this.fileService.addRef(model.teaserId, {
        itemId: model._id,
        itemType: REF_TYPE.VIDEO
      }),
      model.fileId && this.fileService.addRef(model.fileId, {
        itemType: REF_TYPE.VIDEO,
        itemId: model._id
      })
    ]);
    if (model.status === VIDEO_STATUS.ACTIVE) {
      await this.queueEventService.publish(
        PERFORMER_COUNT_VIDEO_CHANNEL,
        {
          channel: PERFORMER_COUNT_VIDEO_CHANNEL,
          eventName: EVENT.CREATED,
          data: VideoDto.fromModel(model)
        }
      );
    }
    // covert video file
    await this.fileService.queueProcessVideo(model.fileId, performer as any, {
      publishChannel: CONVERT_VIDEO_CHANNEL,
      meta: {
        videoId: model._id
      }
    });
    // convert teaser file
    model.teaserId && await this.fileService.queueProcessVideo(model.teaserId, performer as any, {
      publishChannel: CONVERT_TEASER_CHANNEL,
      meta: {
        videoId: model._id
      }
    });

    return VideoDto.fromModel(model);
  }

  public async getDetails(videoId: string): Promise<VideoDto> {
    const video = await this.PerformerVideoModel.findById(videoId);
    if (!video) throw new EntityNotFoundException();
    const participantIds = (video.participantIds || []).filter((p: any) => StringHelper.isObjectId(p));
    const [performer, videoFile, thumbnailFile, teaserFile, participants] = await Promise.all([
      this.performerService.findById(video.performerId),
      this.fileService.findById(video.fileId),
      video.thumbnailId ? this.fileService.findById(video.thumbnailId) : null,
      video.teaserId ? this.fileService.findById(video.teaserId) : null,
      video.participantIds.length ? await this.performerService.findByIds(participantIds) : []
    ]);

    const dto = VideoDto.fromModel(video);
    await dto.setThumbnail(thumbnailFile);
    await dto.setTeaser(teaserFile, {
      canView: true
    });
    await dto.setVideo(videoFile, {
      canView: true
    });
    dto.setPerformer(performer);
    dto.setParticipants(participants);
    return dto;
  }

  public async userGetDetails(videoId: string, user: UserDto, countryCode: string): Promise<VideoDto> {
    const query = isObjectId(videoId) ? { _id: videoId } : { slug: videoId };
    const video = await this.PerformerVideoModel.findOne(query);
    if (!video) throw new EntityNotFoundException();
    if (countryCode && user && !user?.isPerformer) {
      const isBlocked = await this.performerBlockService.checkBlockedCountryByIp(video.performerId, countryCode);
      if (isBlocked) {
        throw new HttpException('Your country has been blocked by this creator', 403);
      }
    }
    // check block by performer
    if (user && !user?.isPerformer) {
      const blocked = await this.performerBlockService.checkBlockedByPerformer(
        video.performerId,
        user._id
      );
      if (blocked) throw new HttpException('You has been blocked by this creator', 403);
    }
    const participantIds = (video.participantIds || []).filter((p: any) => StringHelper.isObjectId(p));
    const fileIds = [video.fileId];
    video.teaserId && fileIds.push(video.teaserId);
    video.thumbnailId && fileIds.push(video.thumbnailId);
    const [performer, files, participants, reactions] = await Promise.all([
      this.performerService.findById(video.performerId),
      this.fileService.findByIds(fileIds),
      video.participantIds.length ? await this.performerService.findByIds(participantIds) : [],
      user ? this.reactionService.findByCreatedBy({ objectId: video._id, createdBy: user?._id }) : []
    ]);

    const dto = VideoDto.fromModel(video);
    const thumbnailFile = files.find((f) => `${f._id}` === `${dto.thumbnailId}`);
    const teaserFile = files.find((f) => `${f._id}` === `${dto.teaserId}`);
    const videoFile = files.find((f) => `${f._id}` === `${dto.fileId}`);
    dto.isLiked = !!reactions.filter((r) => r.action === REACTION.LIKE).length;
    dto.isBookmarked = !!reactions.filter((r) => r.action === REACTION.BOOKMARK).length;
    dto.performer = performer ? PerformerDto.fromModel(performer).toPublicDetailsResponse() : null;
    // TODO check video for sale or subscriber
    if (!dto.isSale) {
      const subscription = user && await this.subscriptionService.findByPerformerIdAndUserId(dto.performerId, user._id);
      dto.isSubscribed = (subscription && moment().isBefore(subscription.expiredAt)) || false;
      if (subscription && subscription.usedFreeSubscription) {
        dto.performer.isFreeSubscription = false;
      }
    }
    if (dto.isSale) {
      const bought = user && await this.tokenTransactionService.checkBought(dto, user);
      dto.isBought = bought;
    }
    if ((user && user.roles && user.roles.includes('admin')) || (user && `${user._id}` === `${dto.performerId}`)) {
      dto.isBought = true;
      dto.isSubscribed = true;
    }
    let canView = (!dto.isSale && dto.isSubscribed) || (dto.isSale && dto.isBought);
    if (video.isSchedule && moment(video.scheduledAt).isBefore(new Date())) {
      canView = false;
    }

    await dto.setThumbnail(thumbnailFile);
    await dto.setTeaser(teaserFile, {
      canView: true
    });
    await dto.setVideo(videoFile, {
      canView
    });
    dto.setPerformer(performer);
    dto.setParticipants(participants);
    await this.increaseView(dto._id);
    return dto;
  }

  public async updateInfo(id: string | ObjectId, payload: VideoUpdatePayload, files: any, updater: UserDto): Promise<VideoDto> {
    const { video: videoFile, thumbnail: thumbnailFile, teaser: teaserFile } = files;
    const video = await this.PerformerVideoModel.findById(id);
    if (!video) {
      throw new EntityNotFoundException();
    }
    const { fileId, thumbnailId, teaserId } = video;
    if (videoFile && videoFile._id) {
      video.fileId = videoFile._id;
    }
    if (thumbnailFile && thumbnailFile._id) {
      video.thumbnailId = thumbnailFile._id;
    }
    if (teaserFile && teaserFile._id) {
      video.teaserId = teaserFile._id;
    }
    if (videoFile && !videoFile?.mimeType?.toLowerCase().includes('video')) {
      await this.fileService.remove(videoFile._id);
      delete video.fileId;
    }
    if (thumbnailFile && !thumbnailFile.isImage()) {
      await this.fileService.remove(thumbnailFile._id);
      delete video.thumbnailId;
    }
    if (teaserFile && !teaserFile.mimeType.toLowerCase().includes('video')) {
      await this.fileService.remove(teaserFile._id);
      delete video.teaserId;
    }
    const oldStatus = video.status;
    let { slug } = video;
    if (payload.title !== video.title) {
      slug = StringHelper.createAlias(payload.title);
      const slugCheck = await this.PerformerVideoModel.countDocuments({
        slug,
        _id: { $ne: video._id }
      });
      if (slugCheck) {
        slug = `${slug}-${StringHelper.randomString(8)}`;
      }
    }
    merge(video, payload);
    if (video.status !== VIDEO_STATUS.FILE_ERROR && payload.status !== VIDEO_STATUS.FILE_ERROR) {
      video.status = payload.status;
    }
    if (payload.tags) {
      video.tags = payload.tags;
      video.markModified('tags');
    }
    if (payload.participantIds) {
      video.set('participantIds', payload.participantIds);
      video.markModified('participantIds');
    }
    video.updatedAt = new Date();
    video.slug = slug;
    await video.save();
    const dto = VideoDto.fromModel(video);
    if (thumbnailFile && `${video.thumbnailId}` !== `${thumbnailId}`) {
      await Promise.all([
        this.fileService.addRef(video.thumbnailId, {
          itemId: video._id,
          itemType: REF_TYPE.VIDEO
        }),
        thumbnailId && this.fileService.remove(thumbnailId),
        this.fileService.createPhotoVaultFile(thumbnailFile, updater)
      ]);
    }
    if (videoFile && `${video.fileId}` !== `${fileId}`) {
      // add ref, remove old file, convert file
      await Promise.all([
        this.fileService.addRef(video.fileId, {
          itemId: video._id,
          itemType: REF_TYPE.VIDEO
        }),
        fileId && this.fileService.remove(fileId),
        this.fileService.queueProcessVideo(video.fileId, updater, {
          publishChannel: CONVERT_VIDEO_CHANNEL,
          meta: {
            videoId: video._id
          }
        })
      ]);
    }
    if (teaserFile && `${video.teaserId}` !== `${teaserId}`) {
      // add ref, remove old file, convert file
      await Promise.all([
        this.fileService.addRef(video.teaserId, {
          itemId: video._id,
          itemType: REF_TYPE.VIDEO
        }),
        teaserId && this.fileService.remove(teaserId),
        this.fileService.queueProcessVideo(video.teaserId, updater, {
          publishChannel: CONVERT_TEASER_CHANNEL,
          meta: {
            videoId: video._id
          }
        })
      ]);
    }
    await this.queueEventService.publish(
      PERFORMER_COUNT_VIDEO_CHANNEL,
      {
        channel: PERFORMER_COUNT_VIDEO_CHANNEL,
        eventName: EVENT.UPDATED,
        data: {
          ...dto,
          oldStatus
        }
      }
    );

    return dto;
  }

  public async delete(id: string, user: UserDto) {
    const video = await this.PerformerVideoModel.findById(id);
    if (!video) {
      throw new EntityNotFoundException();
    }
    await this.PerformerVideoModel.deleteOne({ _id: video._id });
    video.fileId && (await this.fileService.remove(video.fileId));
    video.teaserId && (await this.fileService.remove(video.teaserId));
    video.thumbnailId && (await this.fileService.remove(video.fileId));
    await this.queueEventService.publish(
      PERFORMER_COUNT_VIDEO_CHANNEL,
      {
        eventName: EVENT.DELETED,
        data: { ...VideoDto.fromModel(video), user }
      }
    );

    await this.queueEventService.publish(
      DELETED_ASSETS_CHANNEL,
      {
        channel: DELETED_ASSETS_CHANNEL,
        eventName: EVENT.DELETED,
        data: VideoDto.fromModel(video)
      }
    );

    return true;
  }

  public async deleteFile(id: string, type: string, user: UserDto) {
    const video = await this.PerformerVideoModel.findById(id);
    if (!video) {
      throw new EntityNotFoundException();
    }
    if (user.roles && !user.roles.includes('admin') && `${user._id}` !== `${video.performerId}`) {
      throw new ForbiddenException();
    }
    if (type === 'teaser' && video.teaserId) {
      // await this.fileService.remove(video.teaserId);
      await this.PerformerVideoModel.updateOne({ _id: video._id }, { $unset: { teaserId: null } });
    }
    if (type === 'thumbnail' && video.thumbnailId) {
      // await this.fileService.remove(video.thumbnailId);
      await this.PerformerVideoModel.updateOne({ _id: video._id }, { $unset: { thumbnailId: null } });
    }

    return true;
  }

  public async increaseView(id: string | ObjectId) {
    await this.PerformerVideoModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.views': 1 }
      }
    );
  }

  public async increaseComment(id: string | ObjectId, num = 1) {
    await this.PerformerVideoModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.comments': num }
      }
    );
  }

  public async increaseLike(id: string | ObjectId, num = 1) {
    await this.PerformerVideoModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.likes': num }
      }
    );
  }

  public async increaseFavourite(id: string | ObjectId, num = 1) {
    await this.PerformerVideoModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.bookmarks': num }
      }
    );
  }

  public async totalVideos(): Promise<number> {
    return this.PerformerVideoModel.estimatedDocumentCount();
  }

  public async getVideoFileStatus(feedId: string, fileId: string, user: UserDto) {
    const video = await this.PerformerVideoModel.findById(feedId);
    if (!video) throw new EntityNotFoundException();
    const file = await this.fileService.findById(fileId);
    if (!file) throw new EntityNotFoundException();
    const [isSubscribed, isBought] = await Promise.all([
      user && user._id && this.subscriptionService.checkSubscribed(video.performerId, user._id),
      user && user._id && this.tokenTransactionService.checkBought(video, user)
    ]);
    let canView = isBought || (!video.isSale && isSubscribed) || (video.isSale && !video.price);
    if (video.isSchedule && moment(video.scheduledAt).isBefore(new Date())) {
      canView = false;
    }
    const dto = FileDto.fromModel(file);
    const data = await dto.toPublicResponse({ canView });
    return data;
  }

  public async performerCreate(
    payload: VideoCreatePayload,
    user: UserDto
  ): Promise<VideoDto> {
    const data = {
      ...payload,
      performerId: user._id,
      createdBy: user._id,
      updatedBy: user._id,
      createdAt: new Date(),
      updatedAt: new Date()
    } as any;
    data.slug = StringHelper.createAlias(payload.title);
    const slugCheck = await this.PerformerVideoModel.countDocuments({
      slug: data.slug
    });
    if (slugCheck) {
      data.slug = `${data.slug}-${StringHelper.randomString(8)}`;
    }
    const newVideo = await this.PerformerVideoModel.create(data);
    if (newVideo.fileId) {
      const file = await this.fileService.findById(newVideo.fileId);
      await this.fileService.addRef((file._id), {
        itemId: newVideo._id,
        itemType: REF_TYPE.VIDEO
      });
      // create new file if it is vault
      if (file.isVault) {
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').videoProtectedDir, 'performer-video');
        newVideo.fileId = newFile._id;
      }
    }
    if (newVideo.teaserId) {
      const file = await this.fileService.findById(newVideo.teaserId);
      await this.fileService.addRef((file._id), {
        itemId: newVideo._id,
        itemType: REF_TYPE.VIDEO
      });
      // create new file if it is vault
      if (file.isVault) {
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').videoDir, 'performer-video-teaser');
        newVideo.teaserId = newFile._id;
      }
    }
    if (newVideo.thumbnailId) {
      const file = await this.fileService.findById(newVideo.thumbnailId);
      await this.fileService.addRef((file._id), {
        itemId: newVideo._id,
        itemType: REF_TYPE.FEED
      });
      if (file.isVault) {
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').videoDir, 'performer-thumbnail');
        newVideo.thumbnailId = newFile._id;
      }
    }

    await newVideo.save();
    const dto = VideoDto.fromModel(newVideo)
    await this.queueEventService.publish(
      PERFORMER_COUNT_VIDEO_CHANNEL,
      {
        eventName: EVENT.CREATED,
        data: dto
      }
    )
    return dto
  }

  public async performerUpdate(id: string, payload: VideoUpdatePayload, user: UserDto): Promise<VideoDto> {
    const video = await this.PerformerVideoModel.findById(id);
    if (!video) {
      throw new EntityNotFoundException();
    }
    const { fileId, thumbnailId, teaserId } = video;
    if (thumbnailId && !payload?.thumbnailId) {
      delete video.thumbnailId;
    }
    if (teaserId && !payload?.teaserId) {
      delete video.teaserId;
    }
    const oldStatus = video.status;
    let { slug } = video;
    if (payload.title !== video.title) {
      slug = StringHelper.createAlias(payload.title);
      const slugCheck = await this.PerformerVideoModel.countDocuments({
        slug,
        _id: { $ne: video._id }
      });
      if (slugCheck) {
        slug = `${slug}-${StringHelper.randomString(8)}`;
      }
    }
    merge(video, payload);
    if (video.status !== VIDEO_STATUS.FILE_ERROR && payload.status !== VIDEO_STATUS.FILE_ERROR) {
      video.status = payload.status;
    }
    if (payload.tags) {
      video.tags = payload.tags;
      video.markModified('tags');
    }
    if (payload.participantIds) {
      video.participantIds = payload.participantIds as any;
      video.markModified('participantIds');
    }
    video.updatedAt = new Date();
    video.slug = slug;

    if (fileId && video.fileId && `${video.fileId}` !== `${fileId}`) {
      const file = await this.fileService.findById(video.fileId);
      file && await this.fileService.addRef((file._id), {
        itemId: video._id,
        itemType: REF_TYPE.FEED
      });
      fileId && await this.fileService.remove(fileId);
      if (file.isVault) {
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').videoProtectedDir, 'performer-thumbnail');
        video.thumbnailId = newFile._id;
      }
    }
    if (thumbnailId && video.thumbnailId && `${video.thumbnailId}` !== `${thumbnailId}`) {
      const file = await this.fileService.findById(video.thumbnailId);
      file && await this.fileService.addRef((file._id), {
        itemId: video._id,
        itemType: REF_TYPE.FEED
      });
      thumbnailId && await this.fileService.remove(thumbnailId);
      if (file.isVault) {
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').videoDir, 'performer-video');
        video.thumbnailId = newFile._id;
      }
    }
    if (teaserId && `${video.teaserId}` !== `${teaserId}`) {
      const file = await this.fileService.findById(video.fileId);
      file && await this.fileService.addRef((file._id), {
        itemId: video._id,
        itemType: REF_TYPE.FEED
      });
      teaserId && await this.fileService.remove(teaserId);
      if (file.isVault) {
        // create new file if it is vault
        const newFile = await this.fileService.createFileFromVault(file, user, getConfig('file').videoDir, 'performer-video-teaser');
        video.thumbnailId = newFile._id;
      }
    }

    await video.save();
    const dto = VideoDto.fromModel(video);
    await this.queueEventService.publish(
      PERFORMER_COUNT_VIDEO_CHANNEL,
      {
        eventName: EVENT.UPDATED,
        data: {
          ...dto,
          oldStatus
        }
      }
    );

    return dto;
  }
}
