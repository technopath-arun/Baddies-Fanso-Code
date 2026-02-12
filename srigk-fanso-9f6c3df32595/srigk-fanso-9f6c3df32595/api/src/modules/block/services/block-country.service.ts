import { Injectable, HttpException } from '@nestjs/common';
import { Model } from 'mongoose';
import { EntityNotFoundException } from 'src/kernel';
import { InjectModel } from '@nestjs/mongoose';
import {
  BlockCountryCreatePayload
} from '../payloads';
import { SiteBlockCountry } from '../schemas';
import { SiteBlockCountryDto } from '../dtos';

@Injectable()
export class BlockCountryService {
  constructor(
    @InjectModel(SiteBlockCountry.name)
    private readonly BlockCountryModel: Model<SiteBlockCountry>
  ) { }

  public async create(payload: BlockCountryCreatePayload): Promise<SiteBlockCountryDto> {
    const country = await this.BlockCountryModel.findOne({ countryCode: payload.countryCode });
    if (country) {
      throw new HttpException('ALREADY_BLOCKED', 400);
    }
    const item = await this.BlockCountryModel.create({
      countryCode: payload.countryCode,
      createdAt: new Date()
    });

    return SiteBlockCountryDto.fromModel(item);
  }

  public async getAll(): Promise<SiteBlockCountryDto[]> {
    const items = await this.BlockCountryModel.find({}).lean();
    return items.map((item) => SiteBlockCountryDto.fromModel(item));
  }

  public async delete(countryCode: string): Promise<boolean> {
    const country = await this.BlockCountryModel.findOne({ countryCode });
    if (!country) {
      throw new EntityNotFoundException();
    }
    await this.BlockCountryModel.deleteOne({ _id: country._id });
    return true;
  }

  public async checkCountryBlock(countryCode: string): Promise<{ blocked: boolean }> {
    const country = await this.BlockCountryModel.countDocuments({ countryCode });

    return { blocked: country > 0 };
  }
}
