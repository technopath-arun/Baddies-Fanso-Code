import {
  Injectable,
  Inject,
  forwardRef
} from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import {
  EntityNotFoundException
} from 'src/kernel';
import { UserDto } from 'src/modules/user/dtos';
import { UserService } from 'src/modules/user/services';
import { uniq } from 'lodash';
import { MailerService } from 'src/modules/mailer';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { PerformerBlockCountryDto, PerformerBlockUserDto } from '../dtos';
import {
  PerformerBlockCountriesPayload,
  PerformerBlockUserPayload,
  GetBlockListUserPayload
} from '../payloads';
import { PerformerBlockCountry, PerformerBlockUser } from '../schemas';

@Injectable()
export class PerformerBlockService {
  constructor(
    @InjectModel(PerformerBlockCountry.name)
     private readonly PerformerBlockCountryModel: Model<PerformerBlockCountry>,
    @InjectModel(PerformerBlockUser.name)
    private readonly PerformerBlockUserModel: Model<PerformerBlockUser>,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly mailService: MailerService
  ) { }

  public async findByCountryCode(countryCode:string): Promise<PerformerBlockCountryDto[]> {
    const items = await this.PerformerBlockCountryModel.find({
      countryCodes: {
        $in: [countryCode]
      }
    }).lean();
    return items.map((item) => PerformerBlockCountryDto.fromModel(item));
  }

  public async findBlockCountryBySourceIds(sourceIds: Array<string | ObjectId>): Promise<PerformerBlockCountryDto[]> {
    const items = await this.PerformerBlockCountryModel.find({
      sourceId: {
        $in: sourceIds
      }
    }).lean();
    return items.map((item) => PerformerBlockCountryDto.fromModel(item));
  }

  public async getBlockedCountriesBySourceId(sourceId: string | ObjectId): Promise<PerformerBlockCountryDto> {
    const item = await this.PerformerBlockCountryModel.findOne({
      sourceId
    });
    return PerformerBlockCountryDto.fromModel(item);
  }

  public async findBlockUserBySourceIds(sourceIds: Array<string | ObjectId>, targetId: string | ObjectId): Promise<PerformerBlockUserDto[]> {
    const items = await this.PerformerBlockUserModel.find({
      sourceId: { $in: sourceIds },
      targetId
    }).lean();
    return items.map((item) => PerformerBlockUserDto.fromModel(item));
  }

  public async checkBlockedCountryByIp(
    performerId: string | ObjectId,
    countryCode: string
  ): Promise<boolean> {
    const blockCountries = await this.PerformerBlockCountryModel.findOne({
      sourceId: performerId
    });
    if (
      blockCountries
    ) {
      return blockCountries.countryCodes.indexOf(countryCode) > -1;
    }

    return false;
  }

  public async checkBlockedByPerformer(
    performerId: string | ObjectId,
    userId: string | ObjectId
  ): Promise<boolean> {
    const blocked = await this.PerformerBlockUserModel.countDocuments({
      sourceId: performerId,
      targetId: userId
    });

    return blocked > 0;
  }

  public async performerBlockCountries(
    payload: PerformerBlockCountriesPayload,
    user: UserDto
  ): Promise<PerformerBlockCountryDto> {
    const { countryCodes } = payload;
    let item = await this.PerformerBlockCountryModel.findOne({
      sourceId: user._id
    });
    if (!item) {
      item = new this.PerformerBlockCountryModel();
    }
    item.source = 'performer';
    item.sourceId = user._id;
    item.countryCodes = countryCodes;
    await item.save();
    return PerformerBlockCountryDto.fromModel(item);
  }

  public async blockUser(
    user: UserDto,
    payload: PerformerBlockUserPayload
  ) {
    const blocked = await this.PerformerBlockUserModel.findOne({
      sourceId: user._id,
      targetId: payload.targetId
    });
    if (blocked) {
      return PerformerBlockUserDto.fromModel(blocked);
    }
    const newBlock = await this.PerformerBlockUserModel.create({
      ...payload,
      source: 'performer',
      sourceId: user._id,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const target = await this.userService.findById(payload.targetId);
    // mailer
    target?.email && await this.mailService.send({
      subject: 'Model block',
      to: target.email,
      data: {
        userName: target.name || target.username || `${target.firstName} ${target.lastName}` || 'there',
        message: `${user.name || user.username || 'Model'} has blocked you`
      },
      template: 'block-user-notification'
    });
    return PerformerBlockUserDto.fromModel(newBlock);
  }

  public async unblockUser(user: UserDto, targetId: string) {
    const blocked = await this.PerformerBlockUserModel.findOne({
      sourceId: user._id,
      targetId
    });
    if (!blocked) {
      throw new EntityNotFoundException();
    }
    await this.PerformerBlockUserModel.deleteOne({ _id: blocked._id });
    const target = await this.userService.findById(targetId);
    // mailer
    target?.email && await this.mailService.send({
      subject: 'Model unblock',
      to: target.email,
      data: {
        userName: target.name || target.username || `${target.firstName} ${target.lastName}` || 'there',
        message: `${user.name || user.username || 'Model'} has unblocked you`
      },
      template: 'block-user-notification'
    });
    return { unlocked: true };
  }

  public async getBlockedUsers(
    user: UserDto,
    req: GetBlockListUserPayload
  ) {
    const query: FilterQuery<PerformerBlockUser> = {
      sourceId: user._id
    };
    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.PerformerBlockUserModel
        .find(query)
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset)
        .lean(),
      this.PerformerBlockUserModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const targetIds = uniq(data.map((d) => d.targetId));
    const users = await this.userService.findByIds(targetIds);
    const list = data.map((d) => {
      const dto = PerformerBlockUserDto.fromModel(d);
      const info = users.find((s) => `${s._id}` === `${dto.targetId}`);
      dto.setTargetInfo(info);
      return dto;
    });
    return {
      data: list,
      total
    };
  }

  public async getBlockedListByUserId(userId: ObjectId) {
    const blocks = await this.PerformerBlockUserModel.find({ targetId: userId }).lean();

    return blocks.map((item) => PerformerBlockUserDto.fromModel(item));
  }
}
