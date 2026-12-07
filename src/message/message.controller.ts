import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Request,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation } from '@nestjs/swagger';
import { MessageType, Role } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { Auth } from 'src/common/decorators/auth.decorator';
import { Roles } from 'src/common/decorators/role.decorator';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { MESSAGE_ERROR } from 'src/constants/errors/message';
import { MESSAGE_SUCCESS } from 'src/constants/success/message';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { GetMessageResponseDto, ReadMessageCountDto } from './dto/response-message.dto';
import { MessageService } from './message.service';

@Controller('messages')
@Roles(Role.CUSTOMER, Role.TECHNICIAN)
@Auth()
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  /**
   * 📨 Send a message with optional file attachments
   */
  @Post('send')
  @ApiOperation({ summary: 'Send message with optional attachments' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        chatId: { type: 'string', description: 'Chat ID' },
        content: { type: 'string', description: 'Message content' },
        attachments: { type: 'array', items: { type: 'string', format: 'binary' }, default: [] },
      },
    },
  })
  @UseInterceptors(FilesInterceptor('files', 5)) // Max 5 files
  async sendMessage(@Request() req, @UploadedFiles() files: Express.Multer.File[]) {
    const { chatId, content } = req.body;

    if (!chatId) {
      return SerializeHttpResponse({}, HttpStatus.BAD_REQUEST, MESSAGE_ERROR.CHAT_ID_REQUIRED);
    }

    if (!content && !files.length) {
      return SerializeHttpResponse({}, HttpStatus.BAD_REQUEST, MESSAGE_ERROR.CONTENT_REQUIRED);
    }

    const message = await this.messageService.processMessage(
      req.user,
      chatId,
      content,
      files,
      MessageType.USER_GENERATED,
    );
    return SerializeHttpResponse(
      { data: { message } },
      HttpStatus.CREATED,
      MESSAGE_SUCCESS.MESSAGE_SENT_SUCCESSFULLY,
    );
  }

  /**
   * 📜 Get all messages by chat ID
   */
  @Get(':chatId')
  async getMessages(@Param('chatId') chatId: string) {
    const chatMessages = await this.messageService.getMessagesByChat(chatId);
    return SerializeHttpResponse(
      plainToInstance(GetMessageResponseDto, chatMessages),
      HttpStatus.OK,
      MESSAGE_SUCCESS.MESSAGES_RETRIEVED,
    );
  }

  @Patch('mark-read/:chatId')
  async markMessagesRead(@Req() req: ICustomRequest, @Param('chatId') chatId: string) {
    const userId = req.user.id; // Get userId from authenticated request

    // Call service to mark messages as read and emit event
    const readMessage = await this.messageService.markMessagesAsRead(chatId, userId);

    return SerializeHttpResponse(
      plainToInstance(ReadMessageCountDto, readMessage),
      HttpStatus.OK,
      MESSAGE_SUCCESS.MESSAGES_MARKED_AS_READ,
    );
  }
}
