import { Injectable } from '@nestjs/common';
import { Model, SortOrder } from 'mongoose';
import { PageableData } from 'src/kernel';
import { FileService } from 'src/modules/file/services';
import { InjectModel } from '@nestjs/mongoose';
import { BannerDto } from '../dtos';
import { BannerSearchRequest } from '../payloads';
import { Banner } from '../schemas';

@Injectable()
export class BannerSearchService {
  constructor(
    @InjectModel(Banner.name) private readonly BannerModel: Model<Banner>,
    private readonly fileService: FileService
  ) { }

  public async search(
    req: BannerSearchRequest
  ): Promise<PageableData<BannerDto>> {
    const query = {} as any;
    if (req.status) query.status = req.status;
    if (req.position) query.position = req.position;
    if (req.q) query.title = { $regex: req.q };
    let sort: Record<string, SortOrder> = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.BannerModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.BannerModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const fileIds = data.map((d) => d.fileId);
    const files = fileIds.length ? await this.fileService.findByIds(fileIds) : [];
    const banners = await data.reduce(async (cb, banner) => {
      const results = await cb;
      const dto = BannerDto.fromModel(banner);
      const file = files.find((f) => f._id.toString() === banner.fileId?.toString());
      await dto.setPhoto(file);
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: banners,
      total
    };
  }
}
