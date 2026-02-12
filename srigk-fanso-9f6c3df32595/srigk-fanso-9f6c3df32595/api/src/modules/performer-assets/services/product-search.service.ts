import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { FilterQuery, Model, SortOrder } from 'mongoose';
import { PageableData } from 'src/kernel';
import { PerformerService } from 'src/modules/performer/services';
import { FileService } from 'src/modules/file/services';
import { UserDto } from 'src/modules/user/dtos';
import * as moment from 'moment';
import { InjectModel } from '@nestjs/mongoose';
import { ProductDto } from '../dtos';
import { ProductSearchRequest } from '../payloads';
import { Product } from '../schemas';

@Injectable()
export class ProductSearchService {
  constructor(
    @InjectModel(Product.name) private readonly ProductModel: Model<Product>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    private readonly fileService: FileService
  ) { }

  public async adminSearch(
    req: ProductSearchRequest
  ): Promise<PageableData<ProductDto>> {
    const query: FilterQuery<Product> = {};
    if (req.performerId) query.performerId = req.performerId;
    if (req.status) query.status = req.status;

    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gt: moment(req.fromDate).startOf('day').toDate(),
        $lt: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          name: { $regex: regexp }
        }
      ];
    }
    let sort: Record<string, SortOrder> = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.ProductModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.ProductModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = data.map((d) => d.performerId);
    const imageIds = data.map((d) => d.imageId);
    const [performers, images] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      imageIds.length ? this.fileService.findByIds(imageIds) : []
    ]);
    const products = await data.reduce(async (cb, product) => {
      const results = await cb;
      const dto = ProductDto.fromModel(product);
      const performer = performers.find(
        (p) => p._id.toString() === product.performerId.toString()
      );
      dto.setPerformer(performer);
      const file = images.length > 0 && product.imageId
        ? images.find((f) => f._id.toString() === product.imageId.toString())
        : null;
      await dto.setImage(file);

      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: products,
      total
    };
  }

  public async performerSearch(
    req: ProductSearchRequest,
    user: UserDto
  ): Promise<PageableData<ProductDto>> {
    const query: FilterQuery<Product> = {
      performerId: user._id
    };
    if (req.status) query.status = req.status;
    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gt: moment(req.fromDate).startOf('day').toDate(),
        $lt: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          name: { $regex: regexp }
        }
      ];
    }

    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.ProductModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.ProductModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = data.map((d) => d.performerId);
    const imageIds = data.map((d) => d.imageId);
    const [performers, images] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      imageIds.length ? this.fileService.findByIds(imageIds) : []
    ]);
    const products: Array<ProductDto> = await data.reduce(async (cb, product) => {
      const results = await cb;
      const dto = ProductDto.fromModel(product);
      const performer = performers.find(
        (p) => p && p._id.toString() === product.performerId.toString()
      );
      dto.setPerformer(performer);
      const file = images.length > 0 && product.imageId
        ? images.find((f) => f._id.toString() === product.imageId.toString())
        : null;
      await dto.setImage(file);
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: products,
      total
    };
  }

  public async userSearch(
    req: ProductSearchRequest
  ): Promise<PageableData<ProductDto>> {
    const query: FilterQuery<Product> = {};
    if (req.performerId) query.performerId = req.performerId;
    query.status = 'active';
    if (req.excludedId) query._id = { $ne: req.excludedId };

    if (req.fromDate && req.toDate) {
      query.createdAt = {
        $gt: moment(req.fromDate).startOf('day').toDate(),
        $lt: moment(req.toDate).endOf('day').toDate()
      };
    }
    if (req.q) {
      const regexp = new RegExp(
        req.q.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, ''),
        'i'
      );
      query.$or = [
        {
          name: { $regex: regexp }
        },
        {
          description: { $regex: regexp }
        }
      ];
    }

    let sort = {};
    if (req.sort && req.sortBy) {
      sort = {
        [req.sortBy]: req.sort
      };
    }
    const [data, total] = await Promise.all([
      this.ProductModel
        .find(query)
        .lean()
        .sort(sort)
        .limit(req.limit)
        .skip(req.offset),
      this.ProductModel.countDocuments(query)
    ]);

    if (!data.length) {
      return {
        data: [],
        total
      };
    }

    const performerIds = data.map((d) => d.performerId);
    const imageIds = data.map((d) => d.imageId);
    const [performers, images] = await Promise.all([
      performerIds.length ? this.performerService.findByIds(performerIds) : [],
      imageIds.length ? this.fileService.findByIds(imageIds) : []
    ]);
    const products: Array<ProductDto> = await data.reduce(async (cb, product) => {
      const results = await cb;
      const dto = ProductDto.fromModel(product);
      const performer = performers.find((f) => `${f._id}` === `${product?.performerId || ''}`);
      dto.setPerformer(performer);
      const file = images.find((f) => `${f._id}` === `${product?.imageId || ''}`);
      await dto.setImage(file);
      results.push(dto);
      return results;
    }, [] as any);

    return {
      data: products,
      total
    };
  }
}
