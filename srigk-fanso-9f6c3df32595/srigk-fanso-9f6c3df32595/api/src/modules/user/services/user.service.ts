import {
  Injectable, Inject, forwardRef, ForbiddenException
} from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import { FileDto } from 'src/modules/file';
import {
  EntityNotFoundException, StringHelper, QueueMessageService
} from 'src/kernel';
import { EVENT, STATUS } from 'src/kernel/constants';
import { AuthService } from 'src/modules/auth/services';
import { PerformerService } from 'src/modules/performer/services';
import { PerformerDto } from 'src/modules/performer/dtos';
import { omit } from 'lodash';
import { REF_TYPE } from 'src/modules/file/constants';
import { FileService } from 'src/modules/file/services';
import { ObjectId } from 'mongodb';
import { InjectModel } from '@nestjs/mongoose';
import { getName, toObjectId } from 'src/kernel/helpers/string.helper';
import {
  UserUpdatePayload, UserCreatePayload, AdminUpdatePayload, UserRegisterPayload
} from '../payloads';
import { UserDto } from '../dtos';
import {
  DELETE_USER_CHANNEL, ROLE_USER, STATUS_ACTIVE
} from '../constants';
import { EmailHasBeenTakenException } from '../exceptions';
import { UsernameExistedException } from '../exceptions/username-existed.exception';
import { User, UserDocument } from '../schemas/user.schema';

@Injectable()
export class UserService {
  constructor(
    @InjectModel(User.name) private readonly UserModel: Model<UserDocument>,

    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    private readonly queueEventService: QueueMessageService,
    private readonly fileService: FileService
  ) { }

  public async find(params: FilterQuery<User>): Promise<UserDto[]> {
    const items = await this.UserModel.find(params);
    return items.map((item) => UserDto.fromModel(item));
  }

  public async findOne(params: FilterQuery<User>): Promise<UserDto> {
    const item = await this.UserModel.findOne(params);
    return UserDto.fromModel(item);
  }

  // TODO - this function should be removed
  // public async updateOne(query: FilterQuery<User>, params: Record<string, any>, options: Record<string, any>): Promise<UserDto> {
  //   return this.UserModel.updateOne(query, params, options);
  // }

  // TODO - this funciton should be recheck and remove
  // public async updateMany(query: any, params: any, options: any): Promise<any> {
  //   return this.UserModel.updateMany(query, params, options);
  // }

  public async findByUsernameOrEmail(text: string): Promise<UserDto> {
    if (!text) return null;

    const item = await this.UserModel.findOne({
      $or: [{
        email: text.trim().toLowerCase()
      }, {
        username: text.trim().toLowerCase()
      }]
    });
    return UserDto.fromModel(item);
  }

  public async findByEmail(email: string): Promise<UserDto> {
    if (!email) return null;

    const item = await this.UserModel.findOne({ email: email.trim().toLowerCase() });
    if (!item) return null;
    return UserDto.fromModel(item);
  }

  public async findById(id: string | ObjectId): Promise<UserDto> {
    const item = await this.UserModel.findById(id);
    if (!item) return null;

    return UserDto.fromModel(item);
  }

  public async getMe(id: string): Promise<any> {
    const user = await this.findById(id);
    if (user) {
      return user.toResponse(true);
    }

    // TODO - check model profile
    const performer = await this.performerService.getDetails(toObjectId(id));
    if (!performer && !user) {
      throw new EntityNotFoundException();
    }
    return performer.toResponse(true);
  }

  public async findByUsername(username: string): Promise<UserDto> {
    const newUsername = username.trim().toLowerCase();
    const user = await this.UserModel.findOne({ username: newUsername });
    return UserDto.fromModel(user);
  }

  public async findByIds(ids: any[]): Promise<UserDto[]> {
    if (!ids.length) return [];
    const users = await this.UserModel
      .find({ _id: { $in: ids } })
      .lean()
      .exec();
    return users.map((u) => UserDto.fromModel(u));
  }

  public async checkExistedEmailorUsername(payload: Record<string, any>) {
    const data = payload.username ? await this.UserModel.countDocuments({ username: payload.username.trim().toLowerCase() })
      : await this.UserModel.countDocuments({ email: payload.email.toLowerCase() });
    return data;
  }

  public async register(payload: UserRegisterPayload): Promise<UserDto> {
    const data: Record<string, any> = { ...payload };
    if (!data || !data.email) {
      throw new EntityNotFoundException();
    }
    // check exited email in user & performer
    data.email = data.email.toLowerCase();
    const [countUserEmail, countPerformerEmail] = await Promise.all([
      this.UserModel.countDocuments({ email: data.email.trim().toLowerCase() }),
      this.performerService.checkExistedEmailorUsername({ email: data.email })
    ]);
    if (countUserEmail || countPerformerEmail) {
      throw new EmailHasBeenTakenException();
    }
    // check exited username in user & performer
    data.username = (data?.username || `user${StringHelper.randomString(12, '0123456789')}`).trim().toLowerCase();
    const [countUserUsername, countPerformerUsername] = await Promise.all([
      data.username && this.findByUsername(data.username),
      data.username && this.performerService.checkExistedEmailorUsername({ username: data.username })
    ]);
    if (countUserUsername || countPerformerUsername) {
      throw new UsernameExistedException();
    }
    const user: Record<string, any> = { ...data };
    user.balance = 0;
    user.createdAt = new Date();
    user.updatedAt = new Date();
    user.status = STATUS_ACTIVE;
    user.roles = [ROLE_USER];
    if (!user.name) {
      user.name = getName(user.firstName, user.lastName);
    }

    const item = await this.UserModel.create(user);
    return UserDto.fromModel(item);
  }

  // admin create
  public async create(payload: UserCreatePayload): Promise<UserDto> {
    const data = { ...payload };
    if (!data || !data.email) {
      throw new EntityNotFoundException();
    }
    // check exited email in user & performer
    data.email = data.email.toLowerCase();
    const [countUserEmail, countPerformerEmail] = await Promise.all([
      this.UserModel.countDocuments({ email: data.email.trim().toLowerCase() }),
      this.performerService.checkExistedEmailorUsername({ email: data.email })
    ]);
    if (countUserEmail || countPerformerEmail) {
      throw new EmailHasBeenTakenException();
    }
    // check exited username in user & performer
    data.username = (data?.username || `user${StringHelper.randomString(12, '0123456789')}`).trim().toLowerCase();
    const [countUserUsername, countPerformerUsername] = await Promise.all([
      data.username && this.findByUsername(data.username),
      data.username && this.performerService.checkExistedEmailorUsername({ username: data.username })
    ]);
    if (countUserUsername || countPerformerUsername) {
      throw new UsernameExistedException();
    }
    const user: Record<string, any> = { ...data };
    user.createdAt = new Date();
    user.updatedAt = new Date();
    user.status = STATUS_ACTIVE;

    if (!user.name) {
      user.name = getName(user.firstName, user.lastName);
    }
    const item = await this.UserModel.create(user);
    return UserDto.fromModel(item);
  }

  public async socialCreate(payload: Record<string, any>): Promise<UserDto | PerformerDto> {
    const data: Record<string, any> = omit({
      ...payload,
      updatedAt: new Date(),
      createdAt: new Date()
    }, ['balance', 'roles']) as any;

    // check exited username in user & performer
    // if existing email, return that profile
    if (data.email) {
      const user = await this.findByEmail(data.email);
      if (user) return user;
      const performer = await this.performerService.findByEmail(data.email);
      if (performer) return performer;
    }

    const [countUserUsername, countPerformerUsername] = await Promise.all([
      this.findByUsername(data.username),
      this.performerService.checkExistedEmailorUsername({ username: data.username })
    ]);
    if (countUserUsername || countPerformerUsername) {
      data.username = `user${new Date().getTime()}`;
    }
    data.roles = [ROLE_USER];
    data.balance = 0;
    const item = await this.UserModel.create(data);
    return UserDto.fromModel(item);
  }

  // self update
  public async selfUpdate(id: string | ObjectId, payload: UserUpdatePayload, user: UserDto): Promise<any> {
    if (`${user._id}` !== `${id}`) {
      throw new ForbiddenException();
    }

    const data: Record<string, any> = omit({
      ...payload,
      updatedAt: new Date()
    }, ['balance', 'roles']) as any;
    if (!data.name) {
      data.name = getName(data.firstName, data.lastName);
    }

    if (data.username) {
      data.username = (data.username || '').trim().toLowerCase();
      if (data.username !== user.username) {
        const [countUserUsername, countPerformerUsername] = await Promise.all([
          this.UserModel.countDocuments({
            username: data.username,
            _id: { $ne: user._id }
          }),
          this.performerService.checkExistedEmailorUsername({ username: data.username })
        ]);
        if (countUserUsername || countPerformerUsername) {
          throw new UsernameExistedException();
        }
      }
    }
    if (data.email) {
      data.email = (data.email || '').toLowerCase();
      if (data.email !== user.email) {
        const [countUserEmail, countPerformerEmail] = await Promise.all([
          this.UserModel.countDocuments({
            email: data.email.trim().toLowerCase(),
            _id: { $ne: user._id }
          }),
          this.performerService.checkExistedEmailorUsername({ email: data.email })
        ]);
        if (countUserEmail || countPerformerEmail) {
          throw new EmailHasBeenTakenException();
        }
        // TODO - do we need this?
        data.verifiedEmail = false;
      }
    }
    await this.UserModel.updateOne({ _id: id }, data);
    if (data.email && data.email !== user.email) {
      data.email = data.email.toLowerCase();
      if (data.email !== user.email) {
        await this.authService.sendVerificationEmail({
          source: { _id: user._id.toString(), email: data.email },
          sourceType: 'user'
        });
        await this.authService.updateKey({
          source: 'user',
          sourceId: user._id,
          key: data.email
        });
      }
    }
    return this.findById(id);
  }

  public async adminUpdate(id: string | ObjectId, payload: AdminUpdatePayload): Promise<UserDto> {
    const user = await this.UserModel.findById(id);
    if (!user) {
      throw new EntityNotFoundException();
    }

    const data: Record<string, any> = { ...payload };
    if (!data.name) {
      data.name = getName(data.firstName, data.lastName);
    }
    if (data.username) {
      data.username = (data.username || '').trim().toLowerCase();
      if (data.username !== user.username) {
        const [countUserUsername, countPerformerUsername] = await Promise.all([
          this.UserModel.countDocuments({
            username: data.username.trim().toLowerCase(),
            _id: { $ne: user._id }
          }),
          this.performerService.checkExistedEmailorUsername({ username: data.username })
        ]);
        if (countUserUsername || countPerformerUsername) {
          throw new UsernameExistedException();
        }
      }
    }
    if (data.email) {
      data.email = (data.email || '').toLowerCase();
      if (data.email !== user.email) {
        const [countUserEmail, countPerformerEmail] = await Promise.all([
          this.UserModel.countDocuments({
            email: data.email.trim().toLowerCase(),
            _id: { $ne: user._id }
          }),
          this.performerService.checkExistedEmailorUsername({ email: data.email })
        ]);
        if (countUserEmail || countPerformerEmail) {
          throw new EmailHasBeenTakenException();
        }
        data.verifiedEmail = false;
      }
    }
    await this.UserModel.updateOne({ _id: id }, data);
    const newUser = await this.UserModel.findById(id);
    if (data.email && data.email !== user.email) {
      data.email = data.email.toLowerCase();
      if (data.email !== user.email) {
        await this.authService.sendVerificationEmail({
          source: { _id: user._id.toString(), email: data.email },
          sourceType: 'user'
        });
        // TODO - check me
        await this.authService.updateKey({
          source: 'user',
          sourceId: user._id,
          key: data.email
        });
      }
    }
    return UserDto.fromModel(newUser);
  }

  public async updateAvatar(user: UserDto, file: FileDto) {
    await this.UserModel.updateOne(
      { _id: user._id },
      {
        avatarId: file._id,
        avatarPath: file.path
      }
    );
    await this.fileService.addRef(file._id, {
      itemId: user._id,
      itemType: REF_TYPE.USER
    });
    if (user.avatarId && `${user.avatarId}` !== `${file._id}`) {
      await this.fileService.remove(user.avatarId);
    }
    return file;
  }

  public async updateVerificationStatus(userId: string | ObjectId): Promise<any> {
    return this.UserModel.updateOne(
      {
        _id: userId
      },
      { status: STATUS.ACTIVE, verifiedEmail: true, updatedAt: new Date() }
    );
  }

  public async increaseStats(id: string | ObjectId, payload: Record<string, number>) {
    await this.UserModel.updateOne({ _id: id }, { $inc: payload });
  }

  public async increaseBalance(userId: string | ObjectId, num: number) {
    await this.UserModel.updateOne({ _id: userId }, { $inc: { balance: num } });
  }

  public async updateCCbillPaymentInfo(userId: | ObjectId, subscriptionId: string) {
    await this.UserModel.updateOne({ _id: userId }, { ccbillCardToken: subscriptionId, authorisedCard: true });
  }

  public async updateTotalSubscriptions(id: string | ObjectId, totalSubscriptions: number) {
    await this.UserModel.updateOne({ _id: id }, {
      $set: {
        'stats.totalSubscriptions': totalSubscriptions
      }
    });
  }

  public async delete(id: string) {
    if (!StringHelper.isObjectId(id)) throw new ForbiddenException();
    const user = await this.UserModel.findById(id);
    if (!user) throw new EntityNotFoundException();
    await this.UserModel.deleteOne({ _id: id });
    await this.queueEventService.publish(DELETE_USER_CHANNEL, {
      // TODO - recheck channel name
      channel: DELETE_USER_CHANNEL,
      eventName: EVENT.DELETED,
      data: user
    });
    return { deleted: true };
  }

  public async updateEmailVerificationStatus(id: string | ObjectId, verifiedEmail: boolean = true) {
    await this.UserModel.updateOne({ _id: id }, {
      $set: {
        verifiedEmail
      }
    });
  }

  public async countByStatus(status: string): Promise<number> {
    return this.UserModel.countDocuments({ status });
  }

  public async countByVerifiedEmail(verifiedEmail: boolean): Promise<number> {
    return this.UserModel.countDocuments({ verifiedEmail });
  }
}
