import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { MESSAGE_ERROR } from 'src/constants/errors/message';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { Roles } from '../common/decorators/role.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ICustomRequest } from '../common/interfaces/custom-request';
import { MESSAGE_SUCCESS } from '../constants/success/message';
import { JwtAuthGuard } from '../JWT/guards/jwt-auth.guard';
import { GetMessageResponseDto } from '../message/dto/response-message.dto';
import { CreateSupportChatDto, UpdateSupportChatStatusDto } from './dto/create-support-chat.dto';
import { SendSupportMessageDto } from './dto/send-support-message.dto';
import { SupportChatService } from './support-chat.service';

@Controller('support-chat')
@ApiTags('Support Chat')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class SupportChatController {
  constructor(private readonly supportChatService: SupportChatService) {}

  @Post()
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  async createSupportChat(@Body() createDto: CreateSupportChatDto, @Req() req: ICustomRequest) {
    return await this.supportChatService.createSupportChat(createDto, req.user);
  }

  @Get()
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.TECHNICIAN)
  async getSupportChats(@Req() req: ICustomRequest) {
    return await this.supportChatService.getSupportChats(req.user);
  }

  @Put('status/:id')
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.TECHNICIAN)
  async updateStatus(
    @Param('id') id: string,
    @Body() updateDto: UpdateSupportChatStatusDto,
    @Req() req: ICustomRequest,
  ) {
    return await this.supportChatService.updateSupportChatStatus(id, updateDto, req.user);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.TECHNICIAN)
  async getSupportChatById(@Param('id') id: string, @Req() req: ICustomRequest) {
    return await this.supportChatService.getSupportChatById(id, req.user);
  }

  @Get(':id/messages')
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.TECHNICIAN)
  async getMessages(@Param('id') chatId: string) {
    const chatMessages = await this.supportChatService.getMessagesByChat(chatId);
    return SerializeHttpResponse(
      plainToInstance(GetMessageResponseDto, chatMessages),
      HttpStatus.OK,
      MESSAGE_SUCCESS.MESSAGES_RETRIEVED,
    );
  }

  @Post('send-message')
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.TECHNICIAN)
  @UseInterceptors(FilesInterceptor('files', 5))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        chatId: { type: 'string', description: 'Support chat ID' },
        content: { type: 'string', description: 'Message content' },
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
      },
      required: ['chatId'],
    },
  })
  async sendMessage(
    @Body() messageDto: SendSupportMessageDto,
    @UploadedFiles() files: Express.Multer.File[],
    @Req() req: ICustomRequest,
  ) {
    if (!messageDto.content && (!files || !files.length)) {
      return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, MESSAGE_ERROR.CONTENT_REQUIRED);
    }

    if (!messageDto.content.trim() && (!files || !files.length)) {
      return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, MESSAGE_ERROR.CONTENT_REQUIRED);
    }

    return await this.supportChatService.sendMessage(
      messageDto.chatId,
      messageDto.content,
      req.user,
      files,
    );
  }

  @Patch(':id/mark-read')
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.TECHNICIAN)
  async markMessagesAsRead(@Param('id') id: string, @Req() req: ICustomRequest) {
    return await this.supportChatService.markMessagesAsRead(id, req.user);
  }
}
