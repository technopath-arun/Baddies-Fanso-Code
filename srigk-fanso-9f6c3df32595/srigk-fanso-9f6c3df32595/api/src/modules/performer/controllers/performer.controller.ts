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
  Get,
  Param,
  Query,
  Request,
  UseInterceptors,
  HttpException,
  Inject,
  forwardRef
} from '@nestjs/common';
import {
  DataResponse,
  PageableData,
  getConfig
} from 'src/kernel';
import { AuthService } from 'src/modules/auth/services';
import { LoadUser, RoleGuard } from 'src/modules/auth/guards';
import { CurrentUser, Roles } from 'src/modules/auth/decorators';
import {
  FileUploadInterceptor, FileUploaded, FileDto
} from 'src/modules/file';
import { UserDto } from 'src/modules/user/dtos';
import { S3ObjectCannelACL, Storage } from 'src/modules/file/constants';
import { PERFORMER_STATUSES } from '../constants';
import {
  PerformerDto
} from '../dtos';
import {
  SelfUpdatePayload,
  PerformerSearchPayload,
  BankingSettingPayload,
  PaymentGatewaySettingPayload
} from '../payloads';
import { PerformerService, PerformerSearchService } from '../services';

@Injectable()
@Controller('performers')
export class PerformerController {
  constructor(
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
    private readonly performerService: PerformerService,
    private readonly performerSearchService: PerformerSearchService

  ) { }

  @Get('/me')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async me(
    @Request() req: any
  ): Promise<DataResponse<Partial<PerformerDto>>> {
    const user = await this.performerService.getDetails(req.user._id);
    return DataResponse.ok(PerformerDto.fromModel(user).toResponse(true, false));
  }

  @Get('/user/search')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async usearch(
    @Query() query: PerformerSearchPayload,
    @CurrentUser() currentUser: UserDto
  ): Promise<DataResponse<PageableData<Partial<PerformerDto>>>> {
    const data = await this.performerSearchService.search(query, currentUser);
    return DataResponse.ok(data);
  }

  @Get('/search/random')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async randomSearch(
    @Query() req: PerformerSearchPayload,
    @CurrentUser() currentUser: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.performerSearchService.randomSearch(req, currentUser);
    return DataResponse.ok(data);
  }

  @Put('/me')
  @UseGuards(RoleGuard)
  @Roles('performer')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateUser(
    @Body() payload: SelfUpdatePayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<Partial<PerformerDto>>> {
    await this.performerService.selfUpdate(user, payload);
    const performer = await this.performerService.getDetails(user._id);

    if (payload.password) {
      await this.authService.createAuthPassword({
        source: 'performer',
        sourceId: performer._id,
        type: 'password',
        key: performer.email || performer.username,
        value: payload.password
      });
    }
    return DataResponse.ok(PerformerDto.fromModel(performer).toResponse(true, false));
  }

  @Get('/:username')
  @UseGuards(LoadUser)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async getDetails(
    @Param('username') username: string,
    @CurrentUser() user: UserDto,
    @Query() query: any,
    @Request() req: any
  ): Promise<DataResponse<Partial<PerformerDto>>> {
    const performer = await this.performerService.findByUsername(
      username,
      user,
      req,
      query
    );

    if (!performer || performer.status !== PERFORMER_STATUSES.ACTIVE) {
      throw new HttpException('This account is suspended', 403);
    }

    return DataResponse.ok(performer.toPublicDetailsResponse());
  }

  @Post('/documents/upload/:type')
  @UseGuards(RoleGuard)
  @Roles('performer')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileUploadInterceptor('performer-document', 'file', {
      destination: getConfig('file').documentDir,
      uploadImmediately: true,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async uploadPerformerDocument(
    @CurrentUser() currentUser: PerformerDto,
    @FileUploaded() file: FileDto,
    @Param('type') type: any,
    @Request() req: any
  ): Promise<any> {
    await this.performerService.updateDocument(currentUser._id, file, type);
    return DataResponse.ok({
      ...file,
      url: `${file.getUrl(true)}?performerId=${currentUser._id}&token=${req.jwToken}`
    });
  }

  @Post('/avatar/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('avatar', 'avatar', {
      destination: getConfig('file').avatarDir,
      uploadImmediately: true,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  async uploadPerformerAvatar(
    @FileUploaded() file: FileDto,
    @CurrentUser() performer: UserDto
  ): Promise<any> {
    // TODO - define url for performer id if have?
    await this.performerService.updateAvatar(performer._id, file);
    return DataResponse.ok({
      ...file,
      url: await file.getUrl(true)
    });
  }

  @Post('/cover/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('cover', 'cover', {
      destination: getConfig('file').coverDir,
      uploadImmediately: true,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  async uploadPerformerCover(
    @FileUploaded() file: FileDto,
    @CurrentUser() performer: UserDto
  ): Promise<any> {
    // TODO - define url for performer id if have?
    await this.performerService.updateCover(performer._id, file);
    return DataResponse.ok({
      ...file,
      url: await file.getUrl(true)
    });
  }

  @Post('/welcome-video/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UseInterceptors(
    FileUploadInterceptor('performer-welcome-video', 'welcome-video', {
      destination: getConfig('file').videoDir,
      acl: S3ObjectCannelACL.PublicRead,
      server: Storage.S3
    })
  )
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async uploadPerformerVideo(
    @FileUploaded() file: FileDto,
    @CurrentUser() performer: PerformerDto
  ): Promise<any> {
    // TODO - define url for performer id if have?
    await this.performerService.updateWelcomeVideo(performer._id, file);
    return DataResponse.ok({
      ...file,
      url: file.getUrl(true)
    });
  }

  @Put('/banking-settings')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RoleGuard)
  @Roles('performer')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateBankingSetting(
    @Body() payload: BankingSettingPayload,
    @CurrentUser() user: UserDto
  ) {
    const data = await this.performerService.updateBankingSetting(
      user._id.toString(),
      payload,
      user
    );
    return DataResponse.ok(data);
  }

  @Put('/payment-gateway-settings')
  @Roles('performer')
  @UseGuards(RoleGuard)
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updatePaymentGatewaySetting(
    @Body() payload: PaymentGatewaySettingPayload,
    @CurrentUser() user: UserDto
  ) {
    // eslint-disable-next-line no-param-reassign
    payload.performerId = user._id as any;
    const data = await this.performerService.updatePaymentGateway(payload);
    return DataResponse.ok(data);
  }
}
