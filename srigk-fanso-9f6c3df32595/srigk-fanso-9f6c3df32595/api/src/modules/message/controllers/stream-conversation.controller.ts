import {
  Controller,
  Injectable,
  HttpCode,
  HttpStatus,
  Get,
  UseGuards,
  Body,
  Param,
  Put,
  ValidationPipe,
  UsePipes
} from '@nestjs/common';
import { DataResponse } from 'src/kernel';
import { RoleGuard } from 'src/modules/auth/guards';
import { CurrentUser, Roles } from 'src/modules/auth';
import { UserDto } from 'src/modules/user/dtos';
import { ConversationService } from '../services/conversation.service';
import { ConversationUpdatePayload } from '../payloads';

@Injectable()
@Controller('conversations/stream')
export class StreamConversationController {
  constructor(
    private readonly conversationService: ConversationService
  ) { }

  @Get('/performer/:performerId')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async findConversation(
    @Param('performerId') performerId: string
  ): Promise<DataResponse<any>> {
    const data = await this.conversationService.findPerformerPublicConversation(performerId);
    return DataResponse.ok(data);
  }

  @Put('/:id/update')
  @HttpCode(HttpStatus.OK)
  @Roles('performer')
  @UseGuards(RoleGuard)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async updateConversationName(
    @Param('id') id: string,
    @Body() payload: ConversationUpdatePayload,
    @CurrentUser() user: UserDto
  ) {
    const conversation = await this.conversationService.updateConversationName(id, user, payload);

    return DataResponse.ok(conversation);
  }
}
