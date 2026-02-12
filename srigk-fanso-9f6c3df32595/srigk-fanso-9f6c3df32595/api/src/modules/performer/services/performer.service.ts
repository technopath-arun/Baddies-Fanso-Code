import {
  Injectable, Inject, forwardRef, HttpException
} from '@nestjs/common';
import { FilterQuery, Model, Types } from 'mongoose';
import {
  EntityNotFoundException,
  ForbiddenException,
  QueueEvent,
  QueueMessageService,
  StringHelper,
  getConfig
} from 'src/kernel';
import { FileService, FILE_EVENT } from 'src/modules/file/services';
import { SettingService } from 'src/modules/settings';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { SubscriptionService } from 'src/modules/subscription/services/subscription.service';
import { ReactionService } from 'src/modules/reaction/services/reaction.service';
import { FileDto } from 'src/modules/file';
import { AuthService } from 'src/modules/auth/services';
import { EVENT, STATUS } from 'src/kernel/constants';
import { REACTION } from 'src/modules/reaction/constants';
import { REF_TYPE } from 'src/modules/file/constants';
import {
  PERFORMER_APPROVED_DOCUMENT_CHANNEL,
  DELETE_PERFORMER_CHANNEL,
  PERFORMER_STATUSES,
  PERFORMER_UPDATE_STATUS_CHANNEL
} from 'src/modules/performer/constants';
import { MailerService } from 'src/modules/mailer';
import { UserDto } from 'src/modules/user/dtos';
import { UserService } from 'src/modules/user/services';
import { PerformerBlockService } from 'src/modules/block/services';
import {
  isObjectId,
  toObjectId,
  randomString,
  getName
} from 'src/kernel/helpers/string.helper';
import { FollowService } from 'src/modules/follow/services/follow.service';
import * as moment from 'moment';
import { omit } from 'lodash';
import { ObjectId } from 'mongodb';
import { InjectModel } from '@nestjs/mongoose';
import { CountryService } from 'src/modules/utils/services';
import {
  PerformerBankingSettingDto,
  PerformerDto,
  PerformerPaymentGatewaySettingDto
} from '../dtos';
import { UsernameExistedException, EmailExistedException } from '../exceptions';
import {
  PerformerCreatePayload,
  PerformerUpdatePayload,
  PerformerRegisterPayload,
  SelfUpdatePayload,
  PaymentGatewaySettingPayload,
  CommissionSettingPayload,
  BankingSettingPayload
} from '../payloads';
import {
  BankingSetting,
  BankingSettingDocument,
  PaymentGatewaySetting,
  PaymentGatewaySettingDocument,
  Performer,
  PerformerDocument
} from '../schemas';

const defaultUserName = `creator-${randomString(8, '0123456789')}`;

@Injectable()
export class PerformerService {
  constructor(
    @InjectModel(Performer.name)
    private readonly PerformerModel: Model<PerformerDocument>,
    @InjectModel(PaymentGatewaySetting.name)
    private readonly PaymentGatewaySettingModel: Model<PaymentGatewaySettingDocument>,
    @InjectModel(BankingSetting.name)
    private readonly BankingSettingModel: Model<BankingSettingDocument>,

    @Inject(forwardRef(() => FollowService))
    private readonly followService: FollowService,
    @Inject(forwardRef(() => PerformerBlockService))
    private readonly performerBlockService: PerformerBlockService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
    @Inject(forwardRef(() => ReactionService))
    private readonly reactionService: ReactionService,
    @Inject(forwardRef(() => FileService))
    private readonly fileService: FileService,
    @Inject(forwardRef(() => SubscriptionService))
    private readonly subscriptionService: SubscriptionService,
    private readonly queueEventService: QueueMessageService,
    private readonly mailService: MailerService,
    private readonly countryService: CountryService
  ) {
    this.queueEventService.subscribe(
      'CONVERT_WELCOME_VIDEO_CHANNEL',
      'FILE_PROCESSED_TOPIC',
      this.handleWelcomeVideoFile.bind(this)
    );
  }

  public async handleWelcomeVideoFile({
    data: event
  }: QueueEvent<Record<string, any>>) {
    const { eventName } = event;
    if (eventName !== FILE_EVENT.VIDEO_PROCESSED) {
      return;
    }
    const { performerId } = event.data.meta;
    const [performer, file] = await Promise.all([
      this.PerformerModel.findById(performerId),
      this.fileService.findById(event.data.fileId)
    ]);
    if (!performer) {
      // TODO - delete file?
      await this.fileService.remove(event.data.fileId);
      return;
    }

    performer.welcomeVideoPath = await file.getUrl(true);
    await performer.save();
  }

  public async checkExistedEmailorUsername(payload: {
    username?: string;
    email?: string;
  }): Promise<boolean> {
    const count = payload.username
      ? await this.PerformerModel.countDocuments({
        username: payload.username.trim().toLowerCase()
      })
      : await this.PerformerModel.countDocuments({
        email: payload.email.trim().toLowerCase()
      });
    return count > 0;
  }

  public async findById(id: string | ObjectId): Promise<PerformerDto> {
    const model = await this.PerformerModel.findById(id);
    if (!model) return null;
    return PerformerDto.fromModel(model);
  }

  public async findOne(query: FilterQuery<Performer>): Promise<PerformerDto> {
    const item = await this.PerformerModel.findOne(query);
    return PerformerDto.fromModel(item);
  }

  public async find(query: FilterQuery<Performer>): Promise<PerformerDto[]> {
    const items = await this.PerformerModel.find(query).lean();
    return items.map((item) => PerformerDto.fromModel(item));
  }

  // public async updateOne(query: any, params: any, options = {}): Promise<void> {
  //   await this.PerformerModel.updateOne(query, params, options);
  // }

  public async findByUsernameOrEmail(text: string): Promise<PerformerDto> {
    if (!text) return null;

    const item = await this.PerformerModel.findOne({
      $or: [
        {
          email: text.trim().toLowerCase()
        },
        {
          username: text.trim().toLowerCase()
        }
      ]
    });
    return PerformerDto.fromModel(item);
  }

  public async findByUsername(
    username: string,
    user: UserDto,
    req: any,
    _query: any
  ): Promise<PerformerDto> {
    const query = !isObjectId(username)
      ? { username: username.trim().toLowerCase() }
      : { _id: username };
    const model = await this.PerformerModel.findOne(query);
    if (!model) throw new EntityNotFoundException();

    const { countryCode } = await this.countryService.getCountryByHeaders(
      req,
      _query
    );
    if (
      countryCode
      && `${user?._id}` !== `${model._id}`
      && !user?.isPerformer
    ) {
      const isBlocked = await this.performerBlockService.checkBlockedCountryByIp(
        model._id,
        countryCode
      );
      if (isBlocked) {
        throw new HttpException(
          'Your country has been blocked by this creator',
          403
        );
      }
    }

    const dto = PerformerDto.fromModel(model);
    let isBookMarked = null;
    let isSubscribed = null;
    let isFollowed = null;
    if (user) {
      const isBlockedByPerformer = `${user?._id}` !== `${model._id}`
        && !user?.isPerformer
        && (await this.performerBlockService.checkBlockedByPerformer(
          model._id,
          user._id
        ));
      if (isBlockedByPerformer) throw new HttpException('You has been blocked by this creator', 403);
      // TODO - do not allow to search by query, should check and modify querty
      isBookMarked = await this.reactionService.findOneByAction({
        objectId: model._id,
        createdBy: user._id,
        action: REACTION.BOOKMARK
      });
      const [subscription, following] = await Promise.all([
        // TODO - do not allow to search by query, should check and modify querty
        this.subscriptionService.findByPerformerIdAndUserId(
          model._id,
          user._id
        ),

        this.followService.getFollowing(user._id, model._id)
      ]);
      if (subscription) {
        isSubscribed = moment().isBefore(subscription.expiredAt);
        if (subscription.usedFreeSubscription) {
          dto.isFreeSubscription = false;
        }
      }
      isFollowed = following;
      isSubscribed = (subscription && moment().isBefore(subscription.expiredAt)) || false;
    }
    dto.setIsSubscribed(!!isSubscribed);
    dto.setIsBookmarked(!!isBookMarked);
    dto.setIsFollowed(!!isFollowed);
    if (user?.roles?.includes('admin')) {
      dto.setIsSubscribed(true);
    }
    if (model.welcomeVideoId) {
      const welcomeVideo = await this.fileService.findById(
        model.welcomeVideoId
      );
      await dto.setWelcomeVideo(welcomeVideo);
      // TODO - check me, is it needed?
      if (welcomeVideo && !model.welcomeVideoPath) {
        await this.PerformerModel.updateOne(
          { _id: model._id },
          { welcomeVideoPath: dto.welcomeVideoPath }
        );
      }
    }
    // TODO - this function should be called from adapter / controller
    await this.increaseViewStats(dto._id);
    return dto;
  }

  public async findByEmail(email: string): Promise<PerformerDto> {
    if (!email) return null;

    const model = await this.PerformerModel.findOne({
      email: email.trim().toLowerCase()
    });
    if (!model) return null;
    return PerformerDto.fromModel(model);
  }

  public async findByIds(ids: any[]): Promise<PerformerDto[]> {
    if (!ids.length) return [];
    const performers = await this.PerformerModel.find({
      _id: {
        $in: ids
      }
    });
    return performers.map((p) => PerformerDto.fromModel(p));
  }

  public async getPaymentGatewaySetting(
    performerId: string | ObjectId,
    provider: string
  ): Promise<PerformerPaymentGatewaySettingDto> {
    const model = await this.PaymentGatewaySettingModel.findOne({
      performerId,
      key: provider
    });
    return PerformerPaymentGatewaySettingDto.fromModel(model);
  }

  public async getDetails(id: Types.ObjectId): Promise<PerformerDto> {
    const performer = await this.PerformerModel.findById(id);
    if (!performer) {
      throw new EntityNotFoundException();
    }

    const [documentVerification, idVerification, welcomeVideo] = await Promise.all([
      performer.documentVerificationId
          && this.fileService.findById(performer.documentVerificationId),
      performer.idVerificationId
          && this.fileService.findById(performer.idVerificationId),
      performer.welcomeVideoId
          && this.fileService.findById(performer.welcomeVideoId)
    ]);
    const [paypalSetting, ccbillSetting, blockCountries, bankingInformation] = await Promise.all([
      this.getPaymentGatewaySetting(id, 'paypal'),
      this.getPaymentGatewaySetting(id, 'ccbill'),
      // TODO - check me
      this.performerBlockService.getBlockedCountriesBySourceId(id),
      this.getBankInfo(performer._id)
    ]);

    const dto = PerformerDto.fromModel(performer); // avatar and cover will be populated
    await dto.setWelcomeVideo(welcomeVideo);

    if (idVerification) {
      await dto.setIdVerification(idVerification);
    }
    if (documentVerification) {
      await dto.setDocumentVerification(documentVerification);
    }

    // TODO - update me
    dto.setPaypalSetting(paypalSetting);
    dto.setCCBillSetting(ccbillSetting);
    dto.setBlockCountries(blockCountries);
    dto.setBankingInformation(bankingInformation);
    return dto;
  }

  public async delete(id: string) {
    if (!StringHelper.isObjectId(id)) throw new ForbiddenException();

    const performer = await this.PerformerModel.findById(id);
    if (!performer) throw new EntityNotFoundException();

    await this.PerformerModel.deleteOne({ _id: id });
    // TODO - recheck channel name
    await this.queueEventService.publish(DELETE_PERFORMER_CHANNEL, {
      eventName: EVENT.DELETED,
      data: performer
    });
    return { deleted: true };
  }

  public async create(payload: PerformerCreatePayload): Promise<PerformerDto> {
    const data: Record<string, any> = {
      ...payload,
      updatedAt: new Date(),
      createdAt: new Date()
    };
    const [countPerformerUsername, countUserUsername] = await Promise.all([
      this.PerformerModel.countDocuments({
        username: payload.username.trim().toLowerCase()
      }),
      this.userService.checkExistedEmailorUsername({
        username: payload.username
      })
    ]);
    if (countPerformerUsername || countUserUsername) {
      throw new UsernameExistedException();
    }

    const [countPerformerEmail, countUserEmail] = await Promise.all([
      this.PerformerModel.countDocuments({
        email: payload.email.trim().toLowerCase()
      }),
      this.userService.checkExistedEmailorUsername({ email: payload.email })
    ]);
    if (countPerformerEmail || countUserEmail) {
      throw new EmailExistedException();
    }

    data.username = data.username
      ? data.username.trim().toLowerCase()
      : defaultUserName;
    data.email = data.email.toLowerCase();
    if (data.dateOfBirth) {
      data.dateOfBirth = new Date(data.dateOfBirth);
    }
    if (!data.name) {
      data.name = getName(data.firstName, data.lastName, data.username);
    }

    data.commissionPercentage = SettingService.getValueByKey(
      SETTING_KEYS.PERFORMER_COMMISSION
    );
    data.isFreeSubscription = SettingService.getValueByKey(SETTING_KEYS.FREE_SUBSCRIPTION_ENABLED)
      || true;
    data.durationFreeSubscriptionDays = SettingService.getValueByKey(SETTING_KEYS.FREE_SUBSCRIPTION_DURATION)
      || 1;
    const model = await this.PerformerModel.create(data);

    // TODO - fire event?
    return PerformerDto.fromModel(model);
  }

  public async register(payload: PerformerRegisterPayload): Promise<PerformerDto> {
    const data: Record<string, any> = omit({
      ...payload,
      status: PERFORMER_STATUSES.ACTIVE,
      updatedAt: new Date(),
      createdAt: new Date()
    }, ['balance', 'commissionPercentage']);

    const [countPerformerUsername, countUserUsername] = await Promise.all([
      this.PerformerModel.countDocuments({
        username: payload.username.trim().toLowerCase()
      }),
      this.userService.checkExistedEmailorUsername({
        username: payload.username
      })
    ]);
    if (countPerformerUsername || countUserUsername) {
      throw new UsernameExistedException();
    }

    const [countPerformerEmail, countUserEmail] = await Promise.all([
      this.PerformerModel.countDocuments({
        email: payload.email.trim().toLowerCase()
      }),
      this.userService.checkExistedEmailorUsername({ email: payload.email })
    ]);
    if (countPerformerEmail || countUserEmail) {
      throw new EmailExistedException();
    }

    // if (payload.avatarId) {
    //   const avatar = await this.fileService.findById(payload.avatarId);
    //   if (avatar) {
    //     data.avatarPath = avatar.path;
    //   }
    // }

    data.username = data.username ? data.username.trim().toLowerCase() : defaultUserName;
    data.email = data.email.toLowerCase();
    if (!data.name) {
      data.name = getName(data.firstName, data.lastName, data.username);
    }
    if (data.dateOfBirth) {
      data.dateOfBirth = new Date(data.dateOfBirth);
    }
    data.commissionPercentage = SettingService.getValueByKey(
      SETTING_KEYS.PERFORMER_COMMISSION
    );
    data.isFreeSubscription = SettingService.getValueByKey(SETTING_KEYS.FREE_SUBSCRIPTION_ENABLED)
      || true;
    data.durationFreeSubscriptionDays = SettingService.getValueByKey(SETTING_KEYS.FREE_SUBSCRIPTION_DURATION)
      || 1;
    const model = await this.PerformerModel.create(data);

    const dto = PerformerDto.fromModel(model);
    await Promise.all([
      payload.idVerificationId
        && this.fileService.addRef(payload.idVerificationId, {
          itemId: model._id,
          itemType: REF_TYPE.PERFORMER
        }),
      payload.documentVerificationId
        && this.fileService.addRef(payload.documentVerificationId, {
          itemId: model._id,
          itemType: REF_TYPE.PERFORMER
        })
      // payload.avatarId && this.fileService.addRef(payload.avatarId, {
      //   itemId: performer._id as any,
      //   itemType: REF_TYPE.PERFORMER
      // })
    ]);
    const adminEmail = await SettingService.getValueByKey(
      SETTING_KEYS.ADMIN_EMAIL
    );
    adminEmail
      && (await this.mailService.send({
        subject: 'New performer sign up',
        to: adminEmail,
        data: { performer: dto },
        template: 'new-performer-notify-admin'
      }));

    // TODO - fire event?
    return dto;
  }

  public async adminUpdate(
    id: string,
    payload: PerformerUpdatePayload
  ): Promise<PerformerDto> {
    const performer = await this.PerformerModel.findById(id);
    if (!performer) {
      throw new EntityNotFoundException();
    }

    const data: Record<string, any> = { ...payload };
    if (!data.name) {
      data.name = getName(data.firstName, data.lastName, data.username);
    }
    // check duplicated email
    if (data.email) {
      data.email = data.email.trim().toLowerCase();
      if (data.email !== performer.email) {
        const [emailCheck, countUserEmail] = await Promise.all([
          this.PerformerModel.countDocuments({
            email: data.email,
            _id: { $ne: performer._id }
          }),
          this.userService.checkExistedEmailorUsername({ email: data.email })
        ]);
        if (emailCheck || countUserEmail) {
          throw new EmailExistedException();
        }
      }
    }
    // check duplicated username
    if (data.username) {
      data.username = data.username.trim().toLowerCase();
      if (data.username !== performer.username) {
        const [usernameCheck, countUserUsername] = await Promise.all([
          this.PerformerModel.countDocuments({
            username: data.username,
            _id: { $ne: performer._id }
          }),
          this.userService.checkExistedEmailorUsername({
            username: data.username
          })
        ]);
        if (usernameCheck || countUserUsername) {
          throw new UsernameExistedException();
        }
      }
    }
    if (data.dateOfBirth) {
      data.dateOfBirth = new Date(data.dateOfBirth);
    }
    await this.PerformerModel.updateOne({ _id: id }, data);
    const newPerformer = await this.findById(performer._id);
    const oldVerifiedDocument = performer.verifiedDocument;
    const oldStatus = performer.status;
    // fire event that updated performer status
    if (
      oldVerifiedDocument !== newPerformer.verifiedDocument
      && newPerformer.verifiedDocument
    ) {
      // TODO - recheck model channel name
      await this.queueEventService.publish(
        PERFORMER_APPROVED_DOCUMENT_CHANNEL,
        {
          eventName: EVENT.UPDATED,
          data: {
            ...newPerformer,
            oldVerifiedDocument
          }
        }
      );
    }
    if (oldStatus !== newPerformer.status) {
      await this.queueEventService.publish(PERFORMER_UPDATE_STATUS_CHANNEL, {
        eventName: EVENT.UPDATED,
        data: {
          ...newPerformer,
          oldStatus
        }
      });
    }
    if (newPerformer.email && performer.email !== newPerformer.email) {
      await this.authService.sendVerificationEmail({
        source: { _id: newPerformer._id.toString(), email: newPerformer.email },
        sourceType: 'performer'
      });
      // TODO - do we need this?
      await this.authService.updateKey({
        source: 'performer',
        sourceId: newPerformer._id,
        key: newPerformer.email
      });
    }
    return newPerformer;
  }

  public async selfUpdate(
    user: UserDto,
    payload: SelfUpdatePayload
  ): Promise<boolean> {
    const performer = await this.PerformerModel.findById(user._id);
    if (!performer) {
      throw new EntityNotFoundException();
    }

    const data = omit(payload, ['balance', 'commissionPercentage']) as any;
    if (!data.name) {
      data.name = getName(data.firstName, data.lastName, data.username);
    }
    // check duplicated email
    if (data.email) {
      data.email = data.email.toLowerCase();
      if (data.email !== performer.email) {
        const [emailCheck, countUserEmail] = await Promise.all([
          this.PerformerModel.countDocuments({
            email: data.email,
            _id: { $ne: performer._id }
          }),
          this.userService.checkExistedEmailorUsername({ email: data.email })
        ]);
        if (emailCheck || countUserEmail) {
          throw new EmailExistedException();
        }
        data.verifiedEmail = false;
      }
    }
    // check duplicated username
    if (data.username) {
      data.username = data.username.trim().toLowerCase();
      if (data.username !== performer.username) {
        const [usernameCheck, countUserUsername] = await Promise.all([
          this.PerformerModel.countDocuments({
            username: data.username,
            _id: { $ne: performer._id }
          }),
          this.userService.checkExistedEmailorUsername({
            username: data.username
          })
        ]);
        if (usernameCheck || countUserUsername) {
          throw new UsernameExistedException();
        }
      }
    }
    if (data.dateOfBirth) {
      data.dateOfBirth = new Date(data.dateOfBirth);
    }
    if (payload.avatarId) {
      const file = await this.fileService.findById(payload.avatarId);
      if (file.isVault) {
        const newFile = await this.fileService.createFileFromVault(
          file,
          performer as any,
          getConfig('file').avatarDir,
          'avatar'
        );
        payload.avatarId = newFile._id as any;
        payload.avatarPath = newFile.path;
      }
    }
    if (payload.coverId) {
      const file = await this.fileService.findById(payload.coverId);
      if (file.isVault) {
        const newFile = await this.fileService.createFileFromVault(
          file,
          performer as any,
          getConfig('file').coverDir,
          'cover'
        );
        payload.coverId = newFile._id as any;
        payload.coverPath = newFile.path;
      }
    }
    await this.PerformerModel.updateOne({ _id: user._id }, data);
    const newPerformer = await this.PerformerModel.findById(user._id);
    if (newPerformer.email && performer.email !== newPerformer.email) {
      await this.authService.sendVerificationEmail({
        source: { _id: user._id.toString(), email: data.email },
        sourceType: 'performer'
      });
      await this.authService.updateKey({
        source: 'performer',
        sourceId: user._id,
        key: data.email
      });
    }
    return true;
  }

  public async socialCreate(
    payload: PerformerRegisterPayload
  ): Promise<PerformerDto> {
    const data: Record<string, any> = omit(
      {
        ...payload,
        updatedAt: new Date(),
        createdAt: new Date()
      },
      ['balance', 'commissionPercentage']
    ) as any;
    if (data.username) {
      const [countPerformerUsername, countUserUsername] = await Promise.all([
        this.checkExistedEmailorUsername({ username: data.username }),
        this.userService.checkExistedEmailorUsername({
          username: data.username
        })
      ]);
      if (countPerformerUsername || countUserUsername) {
        data.username = `creator-${new Date().getTime()}`;
      }
    }
    if (!data.name) {
      data.name = data.username;
    }

    if (data.email) {
      const dto = await this.findByEmail(data.email);
      if (dto) return dto;
    }

    const model = await this.PerformerModel.create(data);
    return PerformerDto.fromModel(model);
  }

  public async updateDocument(
    performerId: string | ObjectId,
    file: FileDto,
    type: string
  ) {
    const performer = await this.PerformerModel.findById(performerId);
    if (!performer) throw new EntityNotFoundException();

    const dataToUpdate = type === 'idVerificationId'
      ? {
        idVerificationId: file._id
      }
      : {
        documentVerificationId: file._id
      };
    await this.PerformerModel.updateOne({ _id: performerId }, dataToUpdate);
    await this.fileService.addRef(file._id, {
      itemId: toObjectId(performerId),
      itemType: REF_TYPE.PERFORMER
    });
    if (
      type === 'idVerificationId'
      && performer.idVerificationId
      && `${performer.idVerificationId}` !== `${file._id}`
    ) {
      await this.fileService.remove(performer.idVerificationId);
    }
    if (
      type === 'documentVerificationId'
      && performer.documentVerificationId
      && `${performer.documentVerificationId}` !== `${file._id}`
    ) {
      await this.fileService.remove(performer.documentVerificationId);
    }
    return file;
  }

  public async updateAvatar(performerId: string | ObjectId, file: FileDto) {
    const performer = await this.PerformerModel.findById(performerId);
    if (!performer) throw new EntityNotFoundException();
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        avatarId: file._id,
        avatarPath: file.path
      }
    );
    await this.fileService.addRef(file._id, {
      itemId: toObjectId(performerId),
      itemType: REF_TYPE.PERFORMER
    });

    if (performer.avatarId && `${performer.avatarId}` !== `${file._id}`) {
      await this.fileService.remove(performer.avatarId);
    }

    await this.fileService.createPhotoVaultFile(file, performer as any);

    return file;
  }

  public async updateCover(performerId: string | ObjectId, file: FileDto) {
    const performer = await this.PerformerModel.findById(performerId);
    if (!performer) throw new EntityNotFoundException();
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        coverId: file._id,
        coverPath: file.path
      }
    );
    await this.fileService.addRef(file._id, {
      itemId: toObjectId(performerId),
      itemType: REF_TYPE.PERFORMER
    });
    if (performer.coverId && `${performer.coverId}` !== `${file._id}`) {
      await this.fileService.remove(performer.coverId);
    }

    await this.fileService.createPhotoVaultFile(file, performer as any);
    return file;
  }

  public async updateWelcomeVideo(
    performerId: string | ObjectId,
    file: FileDto
  ) {
    const performer = await this.PerformerModel.findById(performerId);
    if (!performer) throw new EntityNotFoundException();
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        welcomeVideoId: file._id,
        welcomeVideoPath: file.path
      }
    );

    await this.fileService.addRef(file._id, {
      itemId: toObjectId(performerId),
      itemType: REF_TYPE.PERFORMER
    });

    if (
      performer.welcomeVideoId
      && `${performer.welcomeVideoId}` !== `${file._id}`
    ) {
      await this.fileService.remove(performer.welcomeVideoId);
    }
    await this.fileService.queueProcessVideo(file._id, performer as any, {
      publishChannel: 'CONVERT_WELCOME_VIDEO_CHANNEL',
      meta: {
        performerId
      }
    });
    return file;
  }

  public async getBankInfo(
    performerId: string | ObjectId
  ): Promise<PerformerBankingSettingDto> {
    const model = await this.BankingSettingModel.findOne({ performerId });
    return PerformerBankingSettingDto.fromModel(model);
  }

  public async increaseViewStats(id: string | ObjectId, num = 1) {
    await this.PerformerModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.views': num }
      }
    );
  }

  public async updateLastStreamingTime(
    id: string | ObjectId,
    streamTime: number
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.totalStreamTime': streamTime },
        lastStreamingTime: new Date(),
        live: false,
        streamingStatus: 'offline'
      }
    );
  }

  public async increaseFollowers(
    performerId: string | ObjectId,
    num = 1
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        $inc: {
          'stats.followers': num
        }
      }
    );
  }

  // do not allow to update bunk, naming is not good
  // public async updateStats(
  //   id: string | ObjectId,
  //   payload: Record<string, number>
  // ) {
  //   await this.PerformerModel.updateOne({ _id: id }, { $inc: payload });
  // }

  public async goLive(id: string | ObjectId): Promise<void> {
    await this.PerformerModel.updateOne({ _id: id }, { $set: { live: true } });
  }

  // TODO - validate status
  public async setStreamingStatus(
    id: string | ObjectId,
    streamingStatus: string
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      { _id: id },
      { $set: { streamingStatus } }
    );
  }

  public async updatePaymentGateway(
    payload: PaymentGatewaySettingPayload
  ): Promise<PerformerPaymentGatewaySettingDto> {
    let item = await this.PaymentGatewaySettingModel.findOne({
      performerId: payload.performerId,
      key: payload.key
    });
    if (!item) {
      item = new this.PaymentGatewaySettingModel();
    }
    item.key = payload.key;
    item.performerId = payload.performerId as any;
    item.status = 'active';
    item.value = payload.value;
    await item.save();

    return PerformerPaymentGatewaySettingDto.fromModel(item);
  }

  public async getPaymentSetting(
    performerId: string | ObjectId,
    service = 'ccbill'
  ): Promise<PerformerPaymentGatewaySettingDto> {
    const item = await this.PaymentGatewaySettingModel.findOne({
      performerId,
      key: service
    });
    return PerformerPaymentGatewaySettingDto.fromModel(item);
  }

  public async updateSubscriptionStat(performerId: string | ObjectId, num = 1) {
    const performer = await this.PerformerModel.findById(performerId);
    if (!performer) return;
    const minimumVerificationNumber = SettingService.getValueByKey(SETTING_KEYS.PERFORMER_VERIFY_NUMBER) || 5;
    const verifiedAccount = num === 1
      ? performer.stats.subscribers >= minimumVerificationNumber - 1
      : performer.stats.subscribers - 1 < minimumVerificationNumber;
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        $inc: { 'stats.subscribers': num },
        verifiedAccount
      }
    );
  }

  public async increaseLikeStat(
    performerId: string | ObjectId,
    num = 1
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        $inc: { 'stats.likes': num }
      }
    );
  }

  public async updateCommissionSetting(
    performerId: string,
    payload: CommissionSettingPayload
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        commissionPercentage: payload.commissionPercentage
      }
    );
  }

  public async updateBankingSetting(
    performerId: string,
    payload: BankingSettingPayload,
    user: UserDto
  ): Promise<PerformerPaymentGatewaySettingDto> {
    const performer = await this.PerformerModel.findById(performerId);
    if (!performer) throw new EntityNotFoundException();
    if (
      user?.roles
      && !user?.roles.includes('admin')
      && `${user._id}` !== `${performerId}`
    ) {
      throw new HttpException('Permission denied', 403);
    }

    let item = await this.BankingSettingModel.findOne({ performerId });
    if (!item) {
      item = new this.BankingSettingModel(payload);
    }
    item.performerId = performerId as any;
    item.firstName = payload.firstName;
    item.lastName = payload.lastName;
    item.SSN = payload.SSN;
    item.bankName = payload.bankName;
    item.bankAccount = payload.bankAccount;
    item.bankRouting = payload.bankRouting;
    item.bankSwiftCode = payload.bankSwiftCode;
    item.address = payload.address;
    item.city = payload.city;
    item.state = payload.state;
    item.country = payload.country;
    await item.save();
    return PerformerPaymentGatewaySettingDto.fromModel(item);
  }

  public async updateVerificationStatus(
    userId: string | ObjectId
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      {
        _id: userId
      },
      { status: STATUS.ACTIVE, verifiedEmail: true }
    );
  }

  public async updateEmailVerificationStatus(
    userId: string | ObjectId,
    verifiedEmail = true
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      {
        _id: userId
      },
      { verifiedEmail }
    );
  }

  public async increaseBalance(
    performerId: string | ObjectId,
    tokens: number
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      { _id: performerId },
      { $inc: { balance: tokens } }
    );
  }

  public async updateSubscriberStats(
    performerId: string | ObjectId,
    totalSub: number
  ): Promise<void> {
    await this.PerformerModel.updateOne(
      { _id: performerId },
      {
        $set: {
          'stats.subscribers': totalSub
        }
      }
    );
  }

  public async pullCategory(categoryId: ObjectId): Promise<void> {
    await this.PerformerModel.updateMany(
      {
        categoryIds: { $in: categoryId }
      },
      {
        $pull: { categoryIds: categoryId }
      }
    );
  }

  public async countByStatus(status: string): Promise<number> {
    return this.PerformerModel.countDocuments({ status });
  }

  public async countByVerifiedDocument(
    verifiedDocument: boolean
  ): Promise<number> {
    return this.PerformerModel.countDocuments({ verifiedDocument });
  }

  // TODO - check and create a separate system
  public async checkAuthDocument(req: any, user: UserDto) {
    const { query } = req;
    if (user.roles && user.roles.indexOf('admin') > -1) {
      return true;
    }
    if (query.performerId === `${user._id}`) return true;
    throw new ForbiddenException();
  }
}
