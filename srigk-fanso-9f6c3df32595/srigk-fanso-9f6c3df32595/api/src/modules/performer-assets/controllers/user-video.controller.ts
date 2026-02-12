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
import { CurrentUser } from 'src/modules/auth';
import { LoadUser } from 'src/modules/auth/guards';
import { UserDto } from 'src/modules/user/dtos';
import { CountryService } from 'src/modules/utils/services';
import { VideoService } from '../services/video.service';
import { VideoSearchRequest } from '../payloads';
import { VideoSearchService } from '../services/video-search.service';

@Injectable()
@Controller('performer-assets/videos')
export class UserVideosController {
  constructor(
    private readonly videoService: VideoService,
    private readonly videoSearchService: VideoSearchService,
    private readonly countryService: CountryService
  ) { }

  @Get('/search')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async search(
    @Query() req: VideoSearchRequest,
    @CurrentUser() user: UserDto
  ) {
    const resp = await this.videoSearchService.userSearch(req, user);
    return DataResponse.ok(resp);
  }

  @Get('/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LoadUser)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async details(
    @Param('id') id: string,
    @CurrentUser() user: UserDto,
    @Request() req: any,
    @Query() query: any
  ) {
    const { countryCode } = await this.countryService.getCountryByHeaders(req, query);
    const details = await this.videoService.userGetDetails(id, user, countryCode);
    return DataResponse.ok(details);
  }

  @Get('/:videoId/file/:fileId/status')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getVideoStatus(
    @Param('videoId') videoId: string,
    @Param('fileId') fileId: string,
    @CurrentUser() user: UserDto
  ) {
    const data = await this.videoService.getVideoFileStatus(videoId, fileId, user);
    return DataResponse.ok(data);
  }
}
