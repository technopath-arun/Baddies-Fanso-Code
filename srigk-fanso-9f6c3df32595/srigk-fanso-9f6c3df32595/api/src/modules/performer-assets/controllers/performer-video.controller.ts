import {
  Controller,
  Injectable,
  UseGuards,
  Body,
  Post,
  HttpCode,
  HttpStatus,
  Get,
  Param,
  Query,
  UseInterceptors,
  Delete,
  Put,
  UsePipes,
  ValidationPipe,
  ForbiddenException
} from '@nestjs/common';
import { RoleGuard } from 'src/modules/auth/guards';
import { DataResponse, getConfig } from 'src/kernel';
import { CurrentUser, Roles } from 'src/modules/auth';
import {
  MultiFileUploadInterceptor, FilesUploaded, FileDto, FileUploaded, FileUploadInterceptor
} from 'src/modules/file';
import { UserDto } from 'src/modules/user/dtos';
import { S3ObjectCannelACL, Storage } from 'src/modules/file/constants';
import { VideoCreatePayload } from '../payloads/video-create.payload';
import { VideoService } from '../services/video.service';
import { VideoSearchRequest, VideoUpdatePayload } from '../payloads';
import { VideoSearchService } from '../services/video-search.service';

@Injectable()
@Controller('performer/performer-assets/videos')
export class PerformerVideosController {
  constructor(
    private readonly videoService: VideoService,
    private readonly videoSearchService: VideoSearchService
  ) { }

  @Post('/video/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('performer-video', 'file', {
      destination: getConfig('file').videoProtectedDir,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  async uploadVideo(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.videoService.validateVideo(file, user);
    return DataResponse.ok({
      success: true,
      ...file.toResponse(),
      url: file.getUrl()
    });
  }

  @Post('/teaser/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('performer-video-teaser', 'file', {
      destination: getConfig('file').videoDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  async uploadTeaser(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.videoService.validateTeaser(file, user);
    return DataResponse.ok({
      success: true,
      ...file.toResponse(),
      url: file.getUrl()
    });
  }

  @Post('/thumbnail/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('performer-video-thumbnail', 'file', {
      destination: getConfig('file').imageDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  async uploadhumbnail(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.videoService.validateThumbnail(file, user);
    return DataResponse.ok({
      success: true,
      ...file.toResponse(),
      url: file.getUrl()
    });
  }

  @Post('/create')
  @UseGuards(RoleGuard)
  @Roles('performer')
  @HttpCode(HttpStatus.OK)
  async performerCreate(
    @Body() payload: VideoCreatePayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.videoService.performerCreate(payload, user);
    return DataResponse.ok(data);
  }

  @Put('/update/:id')
  @UseGuards(RoleGuard)
  @Roles('performer')
  @HttpCode(HttpStatus.OK)
  async performerUpdate(
    @Param('id') id: string,
    @Body() payload: VideoUpdatePayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.videoService.performerUpdate(id, payload, user);
    return DataResponse.ok(data);
  }

  @Post('/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    // TODO - check and support multiple files!!!
    MultiFileUploadInterceptor(
      [
        {
          type: 'performer-video',
          fieldName: 'video',
          options: {
            destination: getConfig('file').videoDir,
            acl: S3ObjectCannelACL.AuthenticatedRead,
            server: Storage.S3
          }
        },
        {
          type: 'performer-video-teaser',
          fieldName: 'teaser',
          options: {
            destination: getConfig('file').videoDir,
            acl: S3ObjectCannelACL.PublicRead,
            server: Storage.S3
          }
        },
        {
          type: 'performer-video-thumbnail',
          fieldName: 'thumbnail',
          options: {
            destination: getConfig('file').imageDir,
            uploadImmediately: true,
            generateThumbnail: true,
            thumbnailSize: getConfig('image').blurThumbnail,
            acl: S3ObjectCannelACL.PublicRead,
            server: Storage.S3
          }
        }
      ]
    )
  )
  async upload(
    @FilesUploaded() files: Record<string, any>,
    @Body() payload: VideoCreatePayload,
    @CurrentUser() uploader: UserDto
  ): Promise<any> {
    const resp = await this.videoService.create(
      files.video,
      files.teaser,
      files.thumbnail,
      payload,
      uploader
    );
    return DataResponse.ok(resp);
  }

  @Get('/:id/view')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async details(
    @Param('id') id: string
  ) {
    const details = await this.videoService.getDetails(id);
    return DataResponse.ok(details);
  }

  @Get('/search')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async search(
    @Query() req: VideoSearchRequest,
    @CurrentUser() uploader: UserDto
  ) {
    const resp = await this.videoSearchService.performerSearch(req, uploader);
    return DataResponse.ok(resp);
  }

  @Put('/edit/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @UseInterceptors(
    // TODO - check and support multiple files!!!
    MultiFileUploadInterceptor(
      [
        {
          type: 'performer-video',
          fieldName: 'video',
          options: {
            destination: getConfig('file').videoDir,
            acl: S3ObjectCannelACL.AuthenticatedRead,
            server: Storage.S3
          }
        },
        {
          type: 'performer-video-teaser',
          fieldName: 'teaser',
          options: {
            destination: getConfig('file').videoDir,
            acl: S3ObjectCannelACL.PublicRead,
            server: Storage.S3
          }
        },
        {
          type: 'performer-video-thumbnail',
          fieldName: 'thumbnail',
          options: {
            destination: getConfig('file').imageDir,
            generateThumbnail: true,
            uploadImmediately: true,
            thumbnailSize: getConfig('image').blurThumbnail,
            acl: S3ObjectCannelACL.PublicRead,
            server: Storage.S3
          }
        }
      ]
    )
  )
  async update(
    @FilesUploaded() files: Record<string, any>,
    @Param('id') id: string,
    @Body() payload: VideoUpdatePayload,
    @CurrentUser() updater: UserDto
  ) {
    const item = await this.videoService.findById(id);
    if (item?.performerId.toString() !== updater._id.toString()) throw new ForbiddenException();
    const details = await this.videoService.updateInfo(id, payload, files, updater);
    return DataResponse.ok(details);
  }

  @Delete('/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: UserDto
  ) {
    const details = await this.videoService.delete(id, user);
    return DataResponse.ok(details);
  }

  @Delete('/remove-file/:id')
  @HttpCode(HttpStatus.OK)
  @Roles('performer')
  @UseGuards(RoleGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async removeFile(
    @Param('id') id: string,
    @CurrentUser() user: UserDto,
    @Body() payload: { type: string }
  ) {
    const details = await this.videoService.deleteFile(id, payload.type, user);
    return DataResponse.ok(details);
  }
}
