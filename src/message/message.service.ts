import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { SocketEvents } from 'src/common/enums/socket';
import { CHAT_ERRORS } from 'src/constants/errors/chat';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { ChatGateway } from '../chat/chat.gateway';
import { ChatService } from '../chat/chat.service';
import { DatabaseService } from '../database/database.service';
import { UploadService } from '../upload/upload.service';

@Injectable()
export class MessageService {
  constructor(
    private readonly db: DatabaseService,
    private readonly chatService: ChatService,
    private readonly uploadService: UploadService,
    private readonly chatGateway: ChatGateway,
  ) {}

  /**
   * Process message: Validate user, upload files, save message & notify via WebSocket
   */
  async processMessage(
    user: User,
    chatId: string,
    content: string,
    files: Express.Multer.File[],
    messageType,
  ) {
    // Fetch chat details
    const chat = await this.chatService.getChatById(chatId);
    if (!chat) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, CHAT_ERRORS.CHAT_NOT_FOUND);
    }

    // Validate sender & determine receiver
    let from: string;
    let to: string;

    if (chat.customerUserId === user.id) {
      from = chat.customerUserId;
      to = chat.technicianUserId;
    } else if (chat.technicianUserId === user.id) {
      from = chat.technicianUserId;
      to = chat.customerUserId;
    } else {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, CHAT_ERRORS.INVALID_PARTICIPANT);
    }

    // Upload files to S3 using UploadService
    const { data: attachments } =
      files && files.length ? await this.uploadService.upload(files) : { data: [] };

    // Save message in DB
    const savedMessage = await this.createMessage({
      chatId,
      from,
      to,
      content,
      messageType,
      attachments: attachments?.length
        ? { create: attachments.map(({ url, name }) => ({ url, name })) }
        : undefined, // Ensure,
    });

    // Notify receiver via Socket
    this.chatGateway.server.to(chatId).emit(SocketEvents.RECEIVE_MESSAGE, savedMessage);

    return savedMessage;
  }

  /**
   * Save message to DB using DatabaseService
   */
  async createMessage(messageData: Prisma.MessageUncheckedCreateInput) {
    return this.db.message.create({
      data: {
        chatId: messageData.chatId,
        from: messageData.from,
        to: messageData.to,
        content: messageData.content,
        messageType: messageData.messageType,
        isRead: messageData.isRead,
        isDeleted: messageData.isDeleted,
        attachments: messageData.attachments, // Ensure Prisma type matches
      },
      include: {
        attachments: true,
        sender: {
          select: { role: true, profile: { select: { fullName: true, profileImage: true } } },
        },
      },
    });
  }

  /**
   * Retrieve messages by chat ID
   */
  async getMessagesByChat(chatId: string) {
    return this.db.message.findMany({
      where: { chatId },
      include: {
        sender: {
          select: {
            profile: { select: { profileImage: true, fullName: true } },
          },
        },
        attachments: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async markMessagesAsRead(chatId: string, userId: string) {
    // Get chat details to validate user
    const chat = await this.chatService.getChatById(chatId);
    if (!chat) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, CHAT_ERRORS.CHAT_NOT_FOUND);
    }

    // Ensure user is part of the chat
    if (chat.customerUserId !== userId && chat.technicianUserId !== userId) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, CHAT_ERRORS.USER_NOT_IN_CHAT);
    }

    // Mark all unread messages sent to the user as read
    const updatedMessages = await this.db.message.updateMany({
      where: {
        chatId,
        to: userId, // Messages sent *to* the user
        isRead: false,
      },
      data: { isRead: true },
    });

    this.chatGateway.notifyMessageRead({ readBy: userId, chatId });

    return updatedMessages;
  }
}
