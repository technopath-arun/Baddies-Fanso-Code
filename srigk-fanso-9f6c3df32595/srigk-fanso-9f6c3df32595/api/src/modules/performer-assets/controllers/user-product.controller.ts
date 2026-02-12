import {
  Controller,
  Injectable,
  HttpCode,
  HttpStatus,
  Get,
  Param,
  Query,
  UseGuards,
  ValidationPipe,
  UsePipes,
  Request
} from '@nestjs/common';
import { DataResponse } from 'src/kernel';
import { AuthGuard, LoadUser } from 'src/modules/auth/guards';
import { CurrentUser } from 'src/modules/auth';
import { UserDto } from 'src/modules/user/dtos';
import { CountryService } from 'src/modules/utils/services';
import { ProductService } from '../services/product.service';
import { ProductSearchService } from '../services/product-search.service';
import { ProductSearchRequest } from '../payloads';

@Injectable()
@Controller('performer-assets/products')
export class UserProductsController {
  constructor(
    private readonly productService: ProductService,
    private readonly productSearchService: ProductSearchService,
    private readonly countryService: CountryService
  ) { }

  @Get('/search')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async search(
    @Query() req: ProductSearchRequest
  ) {
    const resp = await this.productSearchService.userSearch(req);
    const data = resp.data.map((d) => d.toPublic());
    return DataResponse.ok({
      total: resp.total,
      data
    });
  }

  @Get('/:id')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async details(
    @Param('id') id: string,
    @CurrentUser() user: UserDto,
    @Request() req: any,
    @Query() query: any
  ) {
    const { countryCode } = await this.countryService.getCountryByHeaders(req, query);
    const details = await this.productService.userGetDetails(id, user, countryCode);
    return DataResponse.ok(details.toPublic());
  }

  @Get('/:id/download-link')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getDownloadLink(
    @Param('id') id: string,
    @CurrentUser() user: UserDto
  ) {
    const downloadLink = await this.productService.generateDownloadLink(id, user);
    return DataResponse.ok({
      downloadLink
    });
  }
}
