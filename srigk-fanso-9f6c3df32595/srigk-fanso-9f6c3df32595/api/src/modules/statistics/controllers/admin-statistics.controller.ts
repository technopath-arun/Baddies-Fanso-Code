import {
  HttpCode,
  HttpStatus,
  Controller,
  Get,
  Injectable,
  UseGuards
} from '@nestjs/common';
import { DataResponse } from 'src/kernel';
import { RoleGuard } from 'src/modules/auth/guards';
import { Roles } from 'src/modules/auth';
import { StatisticService } from '../services/statistic.service';

@Injectable()
@Controller('admin/statistics')
export class AdminStatisticController {
  constructor(private readonly statisticService: StatisticService) { }

  @Get('/')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  @UseGuards(RoleGuard)
  async list() {
    const stats = await this.statisticService.stats();
    return DataResponse.ok(stats);
  }

  @Get('/earnings')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  @UseGuards(RoleGuard)
  async earnings() {
    const stats = await this.statisticService.earnings();
    return DataResponse.ok(stats);
  }
}
