import {
  Controller,
  Injectable,
  UseGuards,
  Post,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  Param,
  Get,
  Query,
  Request
} from '@nestjs/common';
import { AuthGuard, LoadUser } from 'src/modules/auth/guards';
import { DataResponse } from 'src/kernel';
import { CurrentUser } from 'src/modules/auth';
import { UserDto } from 'src/modules/user/dtos';
import { CountryService } from 'src/modules/utils/services';
import { FeedService } from '../services';
import { FeedSearchRequest } from '../payloads';
import { FeedDto } from '../dtos';

@Injectable()
@Controller('user/feeds')
export class UserFeedController {
  constructor(
    private readonly feedService: FeedService,
    private readonly countryService: CountryService
  ) { }

  @Get('/')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getPerformerFeeds(
    @Query() query: FeedSearchRequest,
    @CurrentUser() user: UserDto,
    @Request() req: any
  ): Promise<DataResponse<any>> {
    const { countryCode } = await this.countryService.getCountryByHeaders(req, query);
    const data = await this.feedService.userSearchFeeds(query, user, countryCode);
    return DataResponse.ok(data);
  }

  @Get('/search/:username')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async searchWithUsername(
    @Query() query: FeedSearchRequest,
    @CurrentUser() user: UserDto,
    @Request() req: any,
    @Param('username') username: string
  ): Promise<DataResponse<any>> {
    const { countryCode } = await this.countryService.getCountryByHeaders(req, query);
    const data = await this.feedService.userSearchWithUsername(username, query, user, countryCode);
    return DataResponse.ok(data);
  }

  @Get('/:id')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async details(
    @Param('id') id: string,
    @CurrentUser() user: UserDto,
    @Query() query: any,
    @Request() req: any
  ): Promise<DataResponse<FeedDto>> {
    const { countryCode } = await this.countryService.getCountryByHeaders(req, query);
    const data = await this.feedService.findOne(id, user, countryCode);
    return DataResponse.ok(data);
  }

  @Post('/vote/:pollId')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async create(
    @Param('pollId') pollId: string,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.feedService.votePollFeed(pollId, user);
    return DataResponse.ok(data);
  }

  @Get('/:feedId/file/:fileId/status')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getVideoStatus(
    @Param('feedId') feedId: string,
    @Param('fileId') fileId: string,
    @CurrentUser() user: UserDto
  ) {
    const data = await this.feedService.getVideoFileStatus(feedId, fileId, user);
    return DataResponse.ok(data);
  }
}
