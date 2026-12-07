import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Role, SupportStatus } from '@prisma/client';
import { ChatEvents } from 'src/chat/enums/chat.events';
import { SocketEvents } from 'src/common/enums/socket';
import { SUPPORT_CHAT_ERRORS } from 'src/constants/errors/support-chat';
import { SUPPORT_CHAT_SUCCESS } from 'src/constants/success/support-chat';
import { DatabaseService } from 'src/database/database.service';
import { RedisService } from 'src/redis/redis.service';
import { SocketService } from 'src/socket/socket.service';
import { UploadService } from 'src/upload/upload.service';
import { UserDetail } from 'src/users/entity/user.entity';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { CreateSupportChatDto, UpdateSupportChatStatusDto } from './dto/create-support-chat.dto';

@Injectable()
export class SupportChatService {
  private readonly logger = new Logger(SupportChatService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly eventEmitter: EventEmitter2,
    private readonly socketService: SocketService,
    private readonly uploadService: UploadService,
    private readonly redisService: RedisService,
  ) {}

  private async handleSupportMessage(data: { chatId: string; content: string; senderId: string }) {
    try {
      const message = await this.sendMessage(data.chatId, data.content, {
        id: data.senderId,
      } as UserDetail);
      this.socketService.emitToRoom(data.chatId, SocketEvents.SUPPORT_MESSAGE_RECEIVED, message);
    } catch (error) {
      this.logger.error('Error handling support message:', error);
    }
  }

  private async findAvailableAdmin() {
    // Get all admins
    const admins = await this.db.user.findMany({
      where: { role: Role.ADMIN },
      include: {
        _count: {
          select: {
            adminChats: {
              where: { status: SupportStatus.OPEN },
            },
          },
        },
      },
    });

    if (!admins.length) {
      return null;
    }

    // If only one admin, return that admin
    if (admins.length === 1) {
      return admins[0];
    }

    // Find admin with least active chats
    return admins.reduce((prev, current) => {
      return prev._count.adminChats < current._count.adminChats ? prev : current;
    });
  }

  async createSupportChat(createDto: CreateSupportChatDto, user: UserDetail) {
    // Find available admin
    const admin = await this.findAvailableAdmin();
    if (!admin) {
      return SerializeHttpResponse(
        {},
        HttpStatus.SERVICE_UNAVAILABLE,
        SUPPORT_CHAT_ERRORS.NO_ADMIN_AVAILABLE,
      );
    }

    const supportChat = await this.db.supportChat.create({
      data: {
        adminId: admin.id,
        userId: user.id,
        userType: user.role,
        subject: createDto.subject,
        bookingId: createDto.bookingId,
        messages: {
          create: {
            content: createDto.initialMessage,
            senderId: user.id,
          },
        },
      },
      include: {
        messages: {
          include: {
            sender: {
              select: {
                id: true,
                profile: { select: { fullName: true, profileImage: true } },
                role: true,
              },
            },
          },
        },
        booking: true,
        user: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
        admin: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
      },
    });

    // Emit events for real-time updates
    this.eventEmitter.emit(ChatEvents.SUPPORT_CHAT_CREATED, {
      adminData: {
        ...supportChat,
        unreadCount: 1,
        participant: {
          id: supportChat.user.id,
          fullName: supportChat.user.profile?.fullName || '',
          profileImage: supportChat.user.profile?.profileImage || '',
          role: supportChat.user.role,
        },
      },
      userData: {
        ...supportChat,
        unreadCount: 0,
        participant: {
          id: supportChat.admin.id,
          fullName: supportChat.admin.profile?.fullName || '',
          profileImage: supportChat.admin.profile?.profileImage || '',
          role: supportChat.admin.role,
        },
      },
    });

    return SerializeHttpResponse(
      supportChat,
      HttpStatus.CREATED,
      'Support chat created successfully',
    );
  }

  async getSupportChats(user: UserDetail) {
    const where = user.role === Role.ADMIN ? { adminId: user.id } : { userId: user.id };

    const chats = await this.db.supportChat.findMany({
      where: {
        ...where,
        isDeleted: false,
        status: { notIn: [SupportStatus.CLOSED] },
      },
      include: {
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: {
            sender: {
              select: {
                id: true,
                profile: { select: { fullName: true } },
                role: true,
              },
            },
          },
        },
        _count: {
          select: {
            messages: {
              where: {
                isRead: false,
                senderId: { not: user.id },
              },
            },
          },
        },
        user: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
        admin: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
      },
    });

    const formattedChats = chats.map((chat) => {
      const participant = user.role === Role.ADMIN ? chat.user : chat.admin;

      return {
        id: chat.id,
        subject: chat.subject,
        status: chat.status,
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt,
        lastMessage: chat.messages[0] || null,
        unreadCount: chat._count.messages,
        participant: {
          id: participant.id,
          fullName: participant.profile?.fullName || '',
          profileImage: participant.profile?.profileImage || '',
          role: participant.role,
        },
      };
    });

    return SerializeHttpResponse(
      formattedChats,
      HttpStatus.OK,
      SUPPORT_CHAT_SUCCESS.CHATS_RETRIEVED,
    );
  }

  async updateSupportChatStatus(
    chatId: string,
    updateDto: UpdateSupportChatStatusDto,
    user: UserDetail,
  ) {
    const chat = await this.db.supportChat.findFirst({
      where: {
        id: chatId,
        OR: [{ adminId: user.id }, { userId: user.id }],
      },
    });

    if (!chat) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, SUPPORT_CHAT_ERRORS.CHAT_NOT_FOUND);
    }

    // Only admin can close a chat
    if (updateDto.status === SupportStatus.CLOSED && user.role !== Role.ADMIN) {
      return SerializeHttpResponse({}, HttpStatus.FORBIDDEN, SUPPORT_CHAT_ERRORS.UNAUTHORIZED);
    }

    // Cannot reopen a closed chat
    if (chat.status === SupportStatus.CLOSED) {
      return SerializeHttpResponse({}, HttpStatus.FORBIDDEN, SUPPORT_CHAT_ERRORS.CHAT_CLOSED);
    }

    // Non-admin users can only toggle between OPEN and RESOLVED
    if (user.role !== Role.ADMIN && updateDto.status === SupportStatus.CLOSED) {
      return SerializeHttpResponse({}, HttpStatus.FORBIDDEN, SUPPORT_CHAT_ERRORS.UNAUTHORIZED);
    }

    const updatedChat = await this.db.supportChat.update({
      where: { id: chat.id },
      data: { status: updateDto.status },
      include: {
        user: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
        admin: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
      },
    });

    // Emit status update event
    this.eventEmitter.emit(ChatEvents.SUPPORT_CHAT_STATUS_UPDATED, {
      id: chat.id,
      status: updateDto.status,
    });

    return SerializeHttpResponse(updatedChat, HttpStatus.OK, SUPPORT_CHAT_SUCCESS.STATUS_UPDATED);
  }

  async getSupportChatById(chatId: string, user: UserDetail) {
    const chat = await this.db.supportChat.findFirst({
      where: {
        id: chatId,
        OR: [{ adminId: user.id }, { userId: user.id }],
        isDeleted: false,
      },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          include: {
            sender: {
              select: {
                id: true,
                profile: { select: { fullName: true } },
                role: true,
              },
            },
          },
        },
        booking: true,
        user: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
        admin: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
      },
    });

    if (!chat) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, SUPPORT_CHAT_ERRORS.CHAT_NOT_FOUND);
    }

    return SerializeHttpResponse(chat, HttpStatus.OK, SUPPORT_CHAT_SUCCESS.CHAT_RETRIEVED);
  }

  async sendMessage(
    chatId: string,
    content: string,
    sender: UserDetail,
    files?: Express.Multer.File[],
  ) {
    const chat = await this.db.supportChat.findFirst({
      where: {
        id: chatId,
        OR: [{ adminId: sender.id }, { userId: sender.id }],
        isDeleted: false,
      },
      include: {
        user: { select: { id: true } },
        admin: { select: { id: true } },
      },
    });

    if (!chat) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, SUPPORT_CHAT_ERRORS.CHAT_NOT_FOUND);
    }

    let attachments = [];
    if (files?.length) {
      const { data } = await this.uploadService.upload(files);
      attachments = data;
    }

    const message = await this.db.supportMessage.create({
      data: {
        content,
        senderId: sender.id,
        supportChatId: chatId,
        attachments,
      },
      include: {
        sender: {
          select: {
            id: true,
            profile: { select: { fullName: true, profileImage: true } },
            role: true,
          },
        },
      },
    });

    // Format the response with to/from fields as IDs and restructure sender
    const formattedMessage = {
      ...message,
      from: message.sender.id,
      to: sender.id === chat.adminId ? chat.user.id : chat.admin.id,
      sender: {
        id: message.sender.id,
        role: message.sender.role,
        profile: {
          fullName: message.sender.profile?.fullName || '',
          profileImage: message.sender.profile?.profileImage || '',
        },
      },
    };

    // Emit real-time message event using socket service
    this.socketService.emitToRoom(chatId, SocketEvents.SUPPORT_MESSAGE_RECEIVED, formattedMessage);

    return SerializeHttpResponse(
      formattedMessage,
      HttpStatus.CREATED,
      SUPPORT_CHAT_SUCCESS.MESSAGE_SENT,
    );
  }

  async markMessagesAsRead(chatId: string, user: UserDetail) {
    const chat = await this.db.supportChat.findFirst({
      where: {
        id: chatId,
        OR: [{ adminId: user.id }, { userId: user.id }],
      },
    });

    if (!chat) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, SUPPORT_CHAT_ERRORS.CHAT_NOT_FOUND);
    }

    const updatedMessages = await this.db.supportMessage.updateMany({
      where: {
        supportChatId: chatId,
        senderId: { not: user.id },
        isRead: false,
      },
      data: { isRead: true },
    });

    // Notify using socket service
    this.socketService.emitToRoom(chatId, SocketEvents.SUPPORT_MESSAGE_READ, {
      chatId,
      readBy: user.id,
    });

    return SerializeHttpResponse(
      { count: updatedMessages.count },
      HttpStatus.OK,
      SUPPORT_CHAT_SUCCESS.MESSAGES_MARKED_READ,
    );
  }

  async getMessagesByChat(chatId: string) {
    return this.db.supportMessage.findMany({
      where: { supportChatId: chatId },
      include: {
        sender: {
          select: {
            profile: { select: { profileImage: true, fullName: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}
