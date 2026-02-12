import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe
} from '@nestjs/common';
import { DataResponse, getConfig } from 'src/kernel';
import { RoleGuard, AuthGuard } from 'src/modules/auth/guards';
import {
  FileUploaded, FileUploadInterceptor, FileDto
} from 'src/modules/file';
import {
  S3ObjectCannelACL, Storage
} from 'src/modules/file/constants';
import { CurrentUser, Roles } from 'src/modules/auth';
import { UserDto } from 'src/modules/user/dtos';
import { FileService } from 'src/modules/file/services';
import {
  MessageService, NotificationMessageService, StreamMessageService
} from '../services';
import {
  MessageListRequest, MessageCreatePayload, CreateMessageToSourcePayload
} from '../payloads';
import { MessageDto } from '../dtos';

@Injectable()
@Controller('messages')
export class MessageController {
  constructor(
    private readonly messageService: MessageService,
    private readonly streamMessageService: StreamMessageService,
    private readonly notificationMessageService: NotificationMessageService,
    private readonly fileService: FileService
  ) { }

  @Post('/public/file/photo')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @UseInterceptors(
    FileUploadInterceptor(
      'message-photo',
      'file',
      {
        destination: getConfig('file').messageDir,
        acl: S3ObjectCannelACL.PublicRead,
        server: Storage.S3
      }
    )
  )
  async validatePublicPhoto(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ) {
    await this.messageService.validatePhotoFile(file, user, true);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok(res);
  }

  @Post('/private/file/photo')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('message-photo', 'file', {
      destination: getConfig('file').messageProtectedDir,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  async validatePrivatePhoto(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ) {
    await this.messageService.validatePhotoFile(file, user);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok(res);
  }

  @Post('/private/file/video')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  @UseInterceptors(
    FileUploadInterceptor(
      'message-video',
      'file',
      {
        destination: getConfig('file').messageDir,
        acl: S3ObjectCannelACL.AuthenticatedRead,
        server: Storage.S3
      }
    )
  )
  async createVideoFileMessage(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ) {
    await this.messageService.validateVideoFile(file, user);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok(res);
  }

  @Post('/public/file/video')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('message-teaser', 'file', {
      destination: getConfig('file').messageDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  async createTeaserFileMessage(@FileUploaded() file: FileDto, @CurrentUser() user: UserDto) {
    await this.messageService.validateVideoFile(file, user);
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok(res);
  }

  @Post('/public/file/thumbnail')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileUploadInterceptor('message-thumbnail', 'file', {
      destination: getConfig('file').messageDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3,
      uploadImmediately: true
    })
  )
  async validateThumbPhoto(@FileUploaded() file: FileDto) {
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok(res);
  }

  @Post('/public/file/audio')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('message-audio', 'file', {
      destination: getConfig('file').messageDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3,
      uploadImmediately: true
    })
  )
  async createAudioFileMessage(@FileUploaded() file: FileDto) {
    const res = await file.toPublicResponse({ canView: true });
    return DataResponse.ok(res);
  }

  @Post('/read-all/:conversationId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async readAllMessage(
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<MessageDto>> {
    const message = await this.notificationMessageService.recipientReadAllMessageInConversation(user, conversationId);
    return DataResponse.ok(message);
  }

  @Get('/total-unread-messages')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async countTotalUnreadMessage(
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.notificationMessageService.countTotalUnreadMessage(user._id);
    return DataResponse.ok(data);
  }

  @Get('/conversations/:conversationId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async loadMessages(
    @Query() query: MessageListRequest,
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const payload = {
      ...query,
      conversationId
    };
    const data = await this.messageService.loadPrivateMessages(payload, user);
    return DataResponse.ok(data);
  }

  @Post('/conversations/:conversationId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async createMessage(
    @Body() payload: MessageCreatePayload,
    @Param('conversationId') conversationId: string,
    @Request() req: any,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.messageService.createPrivateMessage(
      conversationId,
      payload,
      {
        source: req.authUser.source,
        sourceId: req.authUser.sourceId
      },
      user
    );
    return DataResponse.ok(data);
  }

  @Post('/stream/conversations/:conversationId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async createStreamMessage(
    @Body() payload: MessageCreatePayload,
    @Param('conversationId') conversationId: string,
    @Request() req: any,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.messageService.createPrivateMessage(
      conversationId,
      payload,
      {
        source: req.authUser.source,
        sourceId: req.authUser.sourceId
      },
      user
    );
    return DataResponse.ok(data);
  }

  @Delete('/:messageId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async deleteMessage(
    @Param('messageId') messageId: string,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.messageService.deleteMessage(
      messageId,
      user
    );
    return DataResponse.ok(data);
  }

  @Get('/conversations/public/:conversationId')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async loadPublicMessages(
    @Query() req: MessageListRequest,
    @Param('conversationId') conversationId: string
  ): Promise<DataResponse<any>> {
    // eslint-disable-next-line no-param-reassign
    req.conversationId = conversationId;
    const data = await this.streamMessageService.loadPublicMessages(req);
    return DataResponse.ok(data);
  }

  @Post('/broadcast-message')
  @HttpCode(HttpStatus.OK)
  @Roles('performer')
  @UseGuards(RoleGuard)
  @UsePipes(new ValidationPipe({ transform: true }))
  async sendMessageToSubscribers(
    @Body() payload: CreateMessageToSourcePayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.messageService.sendMessageToSource(user._id, payload);
    return DataResponse.ok(data);
  }

  @Get('/:messageId/file/:fileId/status')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getVideoStatus(
    @Param('messageId') messageId: string,
    @Param('fileId') fileId: string,
    @CurrentUser() user: UserDto
  ) {
    const data = await this.messageService.getVideoFileStatus(messageId, fileId, user);
    return DataResponse.ok(data);
  }
}
