import {
  Controller,
  Injectable,
  HttpCode,
  HttpStatus,
  Get,
  Request,
  ValidationPipe,
  UsePipes,
  Query
} from '@nestjs/common';
import { DataResponse } from 'src/kernel';
import { CountryService } from 'src/modules/utils/services';
import { BlockCountryService } from '../services';

@Injectable()
@Controller('block')
export class BlockController {
  constructor(
    private readonly blockCountryService: BlockCountryService,
    private readonly countryService: CountryService

  ) { }

  @Get('/countries/check')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async blockCountry(
    @Request() req: any,
    @Query() query: any
  ): Promise<DataResponse<any>> {
    const { countryCode, ipAddress } = await this.countryService.getCountryByHeaders(req, query);

    if (countryCode) {
      const check = await this.blockCountryService.checkCountryBlock(countryCode);
      return DataResponse.ok(check);
    }
    if (!['::1', '127.0.0.1'].includes(ipAddress) && !countryCode) {
      try {
        const userCountry = await this.countryService.findCountryByIP(ipAddress) as any;
        if (userCountry && userCountry.status === 'success' && userCountry.countryCode) {
          const check = await this.blockCountryService.checkCountryBlock(userCountry.countryCode);
          return DataResponse.ok(check);
        }
      } catch (e) {
        return DataResponse.ok({ blocked: false });
      }
    }
    return DataResponse.ok({ blocked: false });
  }
}
