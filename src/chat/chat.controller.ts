import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { Roles } from 'src/common/decorators/role.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { APP_ERRORS } from 'src/constants/errors/app';
import { CHAT_SUCCESS } from 'src/constants/success/chat';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { ChatService } from './chat.service';
import { CreateChatDto } from './dto/create-chat.dto';
import { CreateChatResponseDto, GetChatsResponse } from './dto/response.dto';

@UseInterceptors(ClassSerializerInterceptor)
@Controller('chat')
@ApiTags('Chat')
@Roles(Role.ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'UNAUTHORIZED_REQUEST' })
@ApiUnprocessableEntityResponse({ description: 'BAD_REQUEST' })
@ApiInternalServerErrorResponse({
  description: APP_ERRORS.INTERNAL_SERVER_ERROR,
})
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('create')
  @Roles(Role.ADMIN)
  async createChat(@Body() createChatDto: CreateChatDto) {
    const chat = await this.chatService.findOrCreateChat(
      createChatDto.customerId,
      createChatDto.technicianId,
    );
    return SerializeHttpResponse(
      { data: plainToInstance(CreateChatResponseDto, chat) },
      HttpStatus.CREATED,
      CHAT_SUCCESS.CHAT_CREATION,
    );
  }

  @Get('all')
  @ApiCreatedResponse({ description: 'Success response from created booking', type: 'A' })
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  async getUserChats(@Req() req: ICustomRequest) {
    const chats = await this.chatService.getChats(req.user.id);
    return SerializeHttpResponse(
      { data: plainToInstance(GetChatsResponse, chats) },
      HttpStatus.OK,
      CHAT_SUCCESS.CHAT_RETRIEVED,
    );
  }

  @Get(':id')
  @ApiCreatedResponse({ description: 'Success response' })
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  async getUserChatById(@Param('id') id: string, @Req() req: ICustomRequest) {
    return await this.chatService.getUserChatById(id, req.user);
  }
}
