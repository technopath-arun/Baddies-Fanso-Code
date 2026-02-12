import {
  Injectable, Inject, forwardRef,
  HttpException
} from '@nestjs/common';
import { Model } from 'mongoose';
import {
  EntityNotFoundException, QueueMessageService, StringHelper
} from 'src/kernel';
import { FileDto } from 'src/modules/file';
import { FileService } from 'src/modules/file/services';
import { PerformerService } from 'src/modules/performer/services';
import { ReactionService } from 'src/modules/reaction/services/reaction.service';
import { merge, uniq } from 'lodash';
import { EVENT } from 'src/kernel/constants';
import { REACTION } from 'src/modules/reaction/constants';
import { UserDto } from 'src/modules/user/dtos';
import { PerformerDto } from 'src/modules/performer/dtos';
import { isObjectId } from 'src/kernel/helpers/string.helper';
import { TokenTransactionService } from 'src/modules/token-transaction/services';
import { InjectModel } from '@nestjs/mongoose';
import { ObjectId } from 'mongodb';
import { PerformerBlockService } from 'src/modules/block/services';
import { DELETED_ASSETS_CHANNEL, PRODUCT_TYPE } from '../constants';
import { ProductDto } from '../dtos';
import { ProductCreatePayload, ProductUpdatePayload } from '../payloads';
import { InvalidFileException } from '../exceptions';
import { Product } from '../schemas';

export const PERFORMER_PRODUCT_CHANNEL = 'PERFORMER_PRODUCT_CHANNEL';

@Injectable()
export class ProductService {
  constructor(
    @InjectModel(Product.name) private readonly ProductModel: Model<Product>,
    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => ReactionService))
    private readonly reactionService: ReactionService,
    @Inject(forwardRef(() => TokenTransactionService))
    private readonly tokenTransactionService: TokenTransactionService,
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService,
    private readonly performerBlockService: PerformerBlockService
  ) { }

  public async findByIds(ids: string[] | ObjectId[]) {
    if (!ids.length) return [];
    const productIds = uniq((ids as any).map((i) => i.toString()));

    const products = await this.ProductModel
      .find({
        _id: {
          $in: productIds
        }
      })
      .lean()
      .exec();
    return products.map((p) => ProductDto.fromModel(p));
  }

  public async findAllByPerformerId(performerId: string | ObjectId, options: {
    limit: number;
    offset: number;
    sortBy?: string;
  }): Promise<ProductDto[]> {
    const {
      limit,
      offset,
      sortBy = 'createdAt'
    } = options;
    const models = await this.ProductModel.find({ performerId }).limit(limit).skip(offset).sort({
      [sortBy]: 'asc'
    });
    return models.map((model) => ProductDto.fromModel(model));
  }

  public async findById(id: string | ObjectId): Promise<ProductDto> {
    const data = await this.ProductModel.findById(id);
    return ProductDto.fromModel(data);
  }

  public async create(
    payload: ProductCreatePayload,
    digitalFile: FileDto,
    imageFile: FileDto,
    creator?: UserDto
  ): Promise<ProductDto> {
    if (payload.type === PRODUCT_TYPE.DIGITAL && !digitalFile) {
      throw new InvalidFileException('Missing digital file');
    }

    const product = new this.ProductModel(payload);
    if (digitalFile) product.digitalFileId = digitalFile._id;
    if (imageFile) product.imageId = imageFile._id;
    if (creator) {
      if (!product.performerId) {
        product.performerId = creator._id;
      }
    }
    product.createdAt = new Date();
    product.updatedAt = new Date();
    product.slug = StringHelper.createAlias(payload.name);
    const slugCheck = await this.ProductModel.countDocuments({
      slug: product.slug
    });
    if (slugCheck) {
      product.slug = `${product.slug}-${StringHelper.randomString(8)}`;
    }
    await product.save();
    const dto = ProductDto.fromModel(product);

    await this.queueEventService.publish(
      PERFORMER_PRODUCT_CHANNEL,
      {
        eventName: EVENT.CREATED,
        data: dto
      }
    );
    return dto;
  }

  public async update(
    id: string | ObjectId,
    payload: ProductUpdatePayload,
    digitalFile: FileDto,
    imageFile: FileDto
  ): Promise<ProductDto> {
    const product = await this.ProductModel.findOne({ _id: id });
    if (!product) {
      throw new EntityNotFoundException();
    }
    const oldStatus = product.status;

    if (
      payload.type === PRODUCT_TYPE.DIGITAL
      && !product.digitalFileId && !digitalFile
    ) {
      throw new InvalidFileException('Missing digital file');
    }
    let { slug } = product;
    if (payload.name !== product.name) {
      slug = StringHelper.createAlias(payload.name);
      const slugCheck = await this.ProductModel.countDocuments({
        slug,
        _id: { $ne: product._id }
      });
      if (slugCheck) {
        slug = `${slug}-${StringHelper.randomString(8)}`;
      }
    }
    merge(product, payload);
    const deletedFileIds = [];
    if (digitalFile) {
      product.digitalFileId && deletedFileIds.push(product.digitalFileId);
      product.digitalFileId = digitalFile._id;
    }

    if (imageFile) {
      product.imageId && deletedFileIds.push(product.imageId);
      product.imageId = imageFile._id;
    }
    product.updatedAt = new Date();
    product.slug = slug;
    await product.save();
    deletedFileIds.length
      && (await Promise.all(
        deletedFileIds.map((fileId) => this.fileService.remove(fileId))
      ));

    const dto = ProductDto.fromModel(product);
    await this.queueEventService.publish(
      PERFORMER_PRODUCT_CHANNEL,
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

  public async delete(id: string | ObjectId, user: UserDto): Promise<boolean> {
    const product = await this.ProductModel.findOne({ _id: id });
    if (!product) {
      throw new EntityNotFoundException();
    }
    await this.ProductModel.deleteOne({ _id: product._id });
    product.digitalFileId && (await this.fileService.remove(product.digitalFileId));
    product.imageId && (await this.fileService.remove(product.imageId));

    await this.queueEventService.publish(
      PERFORMER_PRODUCT_CHANNEL,
      {
        eventName: EVENT.DELETED,
        data: { ...ProductDto.fromModel(product), user }
      }
    );
    await this.queueEventService.publish(
      DELETED_ASSETS_CHANNEL,
      {
        eventName: EVENT.DELETED,
        data: ProductDto.fromModel(product)
      }
    );
    return true;
  }

  public async getDetails(id: string, user: UserDto) {
    const query = isObjectId(id) ? { _id: id } : { slug: id };
    const product = await this.ProductModel.findOne(query);
    if (!product) {
      throw new EntityNotFoundException();
    }

    const [performer, image, digitalFile] = await Promise.all([
      this.performerService.findById(product.performerId),
      product.imageId ? this.fileService.findById(product.imageId) : null,
      product.digitalFileId ? this.fileService.findById(product.digitalFileId) : null
    ]);
    const bookmark = user && await this.reactionService.checkExisting(product._id, user._id, REACTION.BOOKMARK);
    const dto = ProductDto.fromModel(product);
    dto.setIsBookmarked(!!bookmark);
    await dto.setImage(image);
    if (digitalFile) {
      const bought = await this.tokenTransactionService.checkBought(ProductDto.fromModel(product), user);
      const canView = !!bought || (user && `${user._id}` === `${product.performerId}`) || (user && user.roles && user.roles.includes('admin'));
      await dto.setDigitalFileUrl(digitalFile, {
        canView
      });
    }
    dto.setPerformer(performer);
    // TODO - check me
    await this.ProductModel.updateOne({ _id: product._id }, { $inc: { 'stats.views': 1 } });
    return dto;
  }

  public async userGetDetails(id: string, user: UserDto, countryCode: string) {
    const query = isObjectId(id) ? { _id: id } : { slug: id };
    const product = await this.ProductModel.findOne(query as any);
    if (!product) {
      throw new EntityNotFoundException();
    }
    if (countryCode && user && !user?.isPerformer) {
      const isBlocked = await this.performerBlockService.checkBlockedCountryByIp(product.performerId, countryCode);
      if (isBlocked) {
        throw new HttpException('Your country has been blocked by this creator', 403);
      }
    }
    // check block by performer
    if (user && !user?.isPerformer) {
      const blocked = await this.performerBlockService.checkBlockedByPerformer(
        product.performerId,
        user._id
      );
      if (blocked) throw new HttpException('You has been blocked by this creator', 403);
    }
    const [performer, image] = await Promise.all([
      this.performerService.findById(product.performerId),
      product.imageId ? this.fileService.findById(product.imageId) : null
    ]);
    const bookmark = user && await this.reactionService.checkExisting(product._id, user._id, REACTION.BOOKMARK);
    const dto = ProductDto.fromModel(product);
    dto.isBookMarked = !!bookmark;
    dto.image = image ? await image.getUrl(true) : null;
    dto.performer = PerformerDto.fromModel(performer).toResponse();
    // TODO - move this function to controller or FE code
    await this.ProductModel.updateOne({ _id: product._id }, { $inc: { 'stats.views': 1 } });
    return dto;
  }

  public async updateStock(id: string | ObjectId, num = -1) {
    await this.ProductModel.updateOne(
      { _id: id },
      { $inc: { stock: num } }
    );
  }

  public async updateCommentStats(id: string | ObjectId, num = 1) {
    await this.ProductModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.comments': num }
      }
    );
  }

  public async updateLikeStats(id: string | ObjectId, num = 1) {
    await this.ProductModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.likes': num }
      }
    );
  }

  public async updateBookmarkStats(id: string | ObjectId, num = 1) {
    await this.ProductModel.updateOne(
      { _id: id },
      {
        $inc: { 'stats.bookmarks': num }
      }
    );
  }

  public async generateDownloadLink(productId: string, user: UserDto) {
    const query = isObjectId(productId) ? { _id: productId } : { slug: productId };
    const product = await this.ProductModel.findOne(query as any);
    if (!product.digitalFileId) throw new EntityNotFoundException();
    const file = await this.fileService.findById(product.digitalFileId);
    if (!file) throw new EntityNotFoundException();
    const bought = await this.tokenTransactionService.checkBought(ProductDto.fromModel(product), user);
    const canView = !!bought || (`${user._id}` === `${product.performerId}`) || (user && user.roles && user.roles.includes('admin'));
    if (!canView) return null;

    const fileUrl = await file.getUrl(canView, {
      download: true
    });
    return fileUrl;
  }

  public async totalProducts(): Promise<number> {
    return this.ProductModel.estimatedDocumentCount();
  }
}
