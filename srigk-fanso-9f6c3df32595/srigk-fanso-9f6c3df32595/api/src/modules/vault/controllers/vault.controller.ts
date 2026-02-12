import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Query,
  UsePipes,
  ValidationPipe,
  UseGuards,
  Injectable,
  Delete,
  Param,
  Post,
  UseInterceptors
} from '@nestjs/common';
import { AuthGuard } from 'src/modules/auth/guards';
import { CurrentUser } from 'src/modules/auth';
import { UserDto } from 'src/modules/user/dtos';
import { DataResponse, PageableData, getConfig } from 'src/kernel';
import { FileDto, FileUploadInterceptor, FileUploaded } from 'src/modules/file';
import { S3ObjectCannelACL, Storage } from 'src/modules/file/constants';
import { VaultService } from '../services/vault.service';
import { VaultSearchRequestPayload } from '../payloads';
import { VaultDto } from '../dtos/vault.dto';

@Injectable()
@Controller('vaults')
export class VaultController {
  constructor(private readonly vaultService: VaultService) { }

  @Get('/search')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UsePipes(new ValidationPipe({ transform: true }))
  async search(
    @Query() query: VaultSearchRequestPayload,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<PageableData<VaultDto>>> {
    const vaults = await this.vaultService.search(query, user);
    return DataResponse.ok(vaults);
  }

  @Delete('/delete/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  async delete(
    @Param('id') vaultId: string,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.vaultService.delete(vaultId, user);
    return DataResponse.ok(data);
  }

  @Get('/:id/view')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  async findOne(
    @Param('id') vaultId: string,
    @CurrentUser() user: UserDto
  ): Promise<DataResponse<any>> {
    const data = await this.vaultService.findOne(vaultId, user);
    return DataResponse.ok(data);
  }

  @Post('/photo/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileUploadInterceptor('vault-photo', 'file', {
      destination: getConfig('file').imageDir,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  async uploadImage(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.vaultService.validatePhoto(file, user);
    return DataResponse.ok({
      success: true,
      ...file.toResponse(),
      url: file.getUrl()
    });
  }

  @Post('/video/upload')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileUploadInterceptor('vault-video', 'file', {
      destination: getConfig('file').videoDir,
      acl: S3ObjectCannelACL.AuthenticatedRead,
      server: Storage.S3
    })
  )
  async uploadVideo(
    @FileUploaded() file: FileDto,
    @CurrentUser() user: UserDto
  ): Promise<any> {
    await this.vaultService.validateVideo(file, user);
    return DataResponse.ok({
      success: true,
      ...file.toResponse(),
      url: file.getUrl()
    });
  }
}
