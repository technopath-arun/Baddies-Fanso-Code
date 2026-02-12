import {
  Controller,
  Injectable,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  Param,
  Get,
  Query,
  UseGuards,
  Res,
  Post,
  Request
} from '@nestjs/common';
import { DataResponse } from 'src/kernel';
import { AuthGuard, LoadUser } from 'src/modules/auth/guards';
import { CurrentUser } from 'src/modules/auth';
import { CountryService } from 'src/modules/utils/services';
import { GallerySearchRequest } from '../payloads';
import { GalleryService } from '../services/gallery.service';

@Injectable()
@Controller('performer-assets/galleries')
export class UserGalleryController {
  constructor(
    private readonly galleryService: GalleryService,
    private readonly countryService: CountryService
  ) { }

  @Get('/search')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async searchGallery(
    @Query() query: GallerySearchRequest,
    @CurrentUser() user: any
  ): Promise<any> {
    const resp = await this.galleryService.userSearch(query, user);
    return DataResponse.ok(resp);
  }

  @Get('/:id')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async view(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Request() req: any,
    @Query() query: any
  ) {
    const { countryCode } = await this.countryService.getCountryByHeaders(req, query);
    const resp = await this.galleryService.details(id, user, countryCode);
    return DataResponse.ok(resp);
  }

  @Post('/:id/download-zip')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async download(
    @Res() res: any,
    @Param('id') id: string,
    @CurrentUser() user: any
  ): Promise<any> {
    const resp = await this.galleryService.downloadZipPhotos(id, user);
    return DataResponse.ok(resp);
  }
}
