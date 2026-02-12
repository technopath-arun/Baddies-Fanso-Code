import {
  Controller,
  Injectable,
  UseGuards,
  Body,
  Post,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  Put,
  Param,
  Delete,
  Get,
  Query,
  forwardRef,
  Inject,
  UseInterceptors
} from '@nestjs/common';
import { RoleGuard } from 'src/modules/auth/guards';
import { DataResponse, PageableData, getConfig } from 'src/kernel';
import { CurrentUser, Roles } from 'src/modules/auth';
import { AuthService } from 'src/modules/auth/services';
import { UserDto } from 'src/modules/user/dtos';
import { FileDto, FileUploaded, FileUploadInterceptor } from 'src/modules/file';
import { S3ObjectCannelACL, Storage } from 'src/modules/file/constants';
import {
  FeedCreatePayload, FeedSearchRequest, PollCreatePayload
} from '../payloads';
import { FeedDto } from '../dtos';
import { FeedService, FeedFileService } from '../services';
import { MissingFieldsException } from '../exceptions';

@Injectable()
@Controller('admin/feeds')
export class AdminFeedController {
  constructor(
    private readonly feedService: FeedService,
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
    private readonly feedFileService: FeedFileService
  ) { }

  @Post('/')
  @UseGuards(RoleGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async create(
    @Body() payload: FeedCreatePayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    if (user.roles && user.roles.includes('admin') && !payload.fromSourceId) {
      throw new MissingFieldsException();
    }
    const data = await this.feedService.create(payload, user);
    return DataResponse.ok(data);
  }

  @Get('/')
  @UseGuards(RoleGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getMyFeeds(
    @Query() query: FeedSearchRequest,
    @CurrentUser() performer: UserDto
  ): Promise<DataResponse<PageableData<any>>> {
    const data = await this.feedService.search(query, performer);
    return DataResponse.ok(data);
  }

  @Get('/:id')
  @UseGuards(RoleGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getPerformerFeed(
    @CurrentUser() user: UserDto,
    @Param('id') id: string
  ): Promise<DataResponse<FeedDto>> {
    const data = await this.feedService.findOne(id, user, null);
    return DataResponse.ok(data);
  }

  @Put('/:id')
  @UseGuards(RoleGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateFeed(
    @CurrentUser() user: UserDto,
    @Param('id') id: string,
    @Body() payload: FeedCreatePayload
  ): Promise<DataResponse<any>> {
    const data = await this.feedService.updateFeed(id, user, payload);
    return DataResponse.ok(data);
  }

  @Delete('/:id')
  @UseGuards(RoleGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async deletePerformerFeed(
    @CurrentUser() user: UserDto,
    @Param('id') id: string
  ): Promise<DataResponse<any>> {
    const data = await this.feedService.deleteFeed(id, user);
    return DataResponse.ok(data);
  }

  @Post('/polls')
  @UseGuards(RoleGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async createPollFeed(
    @Body() payload: PollCreatePayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.feedService.createPoll(payload, user);
    return DataResponse.ok(data);
  }

  @Post('photo/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('admin')
  @UseInterceptors(
    FileUploadInterceptor('feed-photo', 'file', {
      destination: getConfig('file').feedDir,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  async uploadImage(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.feedFileService.validatePhoto(file, user);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok({
      success: true,
      ...res
    });
  }

  @Post('video/upload')
  @UseGuards(RoleGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileUploadInterceptor('feed-video', 'file', {
      destination: getConfig('file').feedDir,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async uploadVideo(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.feedFileService.validateVideo(file, user);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok({
      success: true,
      ...res
    });
  }

  @Post('audio/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('admin')
  @UseInterceptors(
    FileUploadInterceptor('feed-audio', 'file', {
      destination: getConfig('file').feedDir,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async uploadAudio(
    @FileUploaded() file: FileDto
  ): Promise<any> {
    await this.feedFileService.validateAudio(file);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok({
      success: true,
      ...res
    });
  }

  @Post('thumbnail/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('admin')
  @UseInterceptors(
    FileUploadInterceptor('feed-photo', 'file', {
      destination: getConfig('file').feedDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async uploadThumb(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.feedFileService.validatePhoto(file, user);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok({
      success: true,
      ...res
    });
  }

  @Post('teaser/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('admin')
  @UseInterceptors(
    FileUploadInterceptor('feed-video', 'file', {
      destination: getConfig('file').feedDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async uploadTeaser(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.feedFileService.validateVideo(file, user);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok({
      success: true,
      ...res
    });
  }
}
