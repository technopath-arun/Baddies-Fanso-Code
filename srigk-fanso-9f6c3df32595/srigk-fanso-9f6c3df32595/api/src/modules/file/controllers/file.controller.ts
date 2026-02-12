import {
  HttpCode,
  HttpStatus,
  Controller,
  Get,
  Query,
  Res,
  ValidationPipe,
  UsePipes,
  ForbiddenException
} from '@nestjs/common';
import { DataResponse } from 'src/kernel';
import { FileService } from '../services';
import { verifyHash } from '../services/disk-storage.service';

@Controller('files')
export class FileController {
  constructor(
    private readonly fileService: FileService
  ) { }

  @Get('download')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  public async downloadFile(
    @Res() response: any,
    @Query('key') key: string
  ): Promise<any> {
    const info = await this.fileService.getStreamToDownload(key);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename=${info.file.name}`
    );

    info.stream.pipe(response);
  }

  @Get('/auth/check')
  async checkAuth(
    @Query() query: Record<string, string>
  ) {
    if (!query.hash) throw new ForbiddenException();
    if (!verifyHash(query.hash)) throw new ForbiddenException();
    // TODO - implement me
    return DataResponse.ok(true);
  }
}
