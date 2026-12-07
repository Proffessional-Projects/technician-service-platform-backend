import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Role } from '@prisma/client';
import { CHAT_ERRORS } from 'src/constants/errors/chat';
import { CHAT_SUCCESS } from 'src/constants/success/chat';
import { UserDetail } from 'src/users/entity/user.entity';
import { UsersService } from 'src/users/users.service';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { DatabaseService } from '../database/database.service';
import { ChatEvents } from './enums/chat.events';
import { IChatCreatedPayload, IChatEntity } from './types/chat.types';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly userService: UsersService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async findOrCreateChat(customerId: string, technicianId: string, bookingId: string = undefined) {
    const existingChat = await this.db.chat.findFirst({
      where: { customerUserId: customerId, technicianUserId: technicianId, bookingId },
      include: {
        customer: {
          select: {
            id: true,
            profile: {
              select: {
                userId: true,
                fullName: true,
                profileImage: true,
                user: { select: { role: true } },
              },
            },
          },
        },
        technician: {
          select: {
            id: true,
            profile: {
              select: {
                userId: true,
                fullName: true,
                profileImage: true,
                user: { select: { role: true } },
              },
            },
          },
        },
      },
    });

    if (existingChat) {
      if (existingChat.isDeleted) {
        await this.db.chat.update({
          where: { id: existingChat.id },
          data: { isDeleted: false },
        });
        existingChat.isDeleted = false;
      }
      return existingChat;
    }

    const dbCustomer = await this.userService.findOneByCondition({
      id: customerId,
      role: Role.CUSTOMER,
    });
    const dbTechnician = await this.userService.findOneByCondition({
      id: technicianId,
      role: Role.TECHNICIAN,
    });

    if (!(dbCustomer && dbTechnician)) {
      return SerializeHttpResponse({}, HttpStatus.FORBIDDEN, CHAT_ERRORS.INVALID_PARTICIPANT);
    }

    const newChat = await this.db.chat.create({
      data: { customerUserId: customerId, technicianUserId: technicianId, bookingId },
      include: {
        customer: {
          select: {
            id: true,
            profile: {
              select: {
                userId: true,
                fullName: true,
                profileImage: true,
                user: { select: { role: true } },
              },
            },
          },
        },
        technician: {
          select: {
            id: true,
            profile: {
              select: {
                userId: true,
                fullName: true,
                profileImage: true,
                user: { select: { role: true } },
              },
            },
          },
        },
      },
    });

    // Prepare chat data for both users
    const chatData = {
      ...newChat,
      participant: {}, // Will be set differently for each user
      lastMessage: null,
      messages: [],
      unreadCount: 0,
      _count: { messages: 0 },
    };

    // Emit events for both users
    const payload: IChatCreatedPayload = {
      customerId,
      technicianId,
      customerChatData: {
        ...chatData,
        participant: {
          id: newChat.technician.profile?.userId || technicianId,
          fullName: newChat.technician.profile?.fullName || '',
          profileImage: newChat.technician.profile?.profileImage || '',
          role: newChat.technician.profile?.user?.role || Role.TECHNICIAN,
        },
      } as IChatEntity,
      technicianChatData: {
        ...chatData,
        participant: {
          id: newChat.customer.profile?.userId || customerId,
          fullName: newChat.customer.profile?.fullName || '',
          profileImage: newChat.customer.profile?.profileImage || '',
          role: newChat.customer.profile?.user?.role || Role.CUSTOMER,
        },
      } as IChatEntity,
    };

    this.eventEmitter.emit(ChatEvents.CHAT_CREATED, payload);

    return newChat;
  }

  async getChatById(id: string) {
    return await this.db.chat.findFirst({
      where: { id },
    });
  }

  async getChats(userId: string) {
    const chats = await this.db.chat.findMany({
      where: { OR: [{ customerUserId: userId }, { technicianUserId: userId }], isDeleted: false },
      include: {
        customer: {
          select: {
            id: true,
            profile: {
              select: { fullName: true, profileImage: true, user: { select: { role: true } } },
            },
          },
        },
        technician: {
          select: {
            id: true,
            profile: {
              select: { fullName: true, profileImage: true, user: { select: { role: true } } },
            },
          },
        },
        booking: {
          select: {
            readableId: true,
          },
        },
        messages: {
          select: {
            id: true,
            content: true,
            isRead: true,
            createdAt: true,
            attachments: true,
            sender: {
              select: {
                id: true,
                profile: { select: { fullName: true, user: { select: { role: true } } } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 1, // Fetch only the latest message
        },
        _count: {
          select: {
            messages: {
              where: { isRead: false, from: { not: userId } }, // Count unread messages for the user
            },
          },
        },
      },
    });

    return chats.map((chat) => ({
      ...chat,
      participant:
        chat.customerUserId === userId
          ? {
              id: chat.technician.id,
              fullName: chat.technician.profile?.fullName || '',
              profileImage: chat.technician.profile?.profileImage || '',
              role: chat.technician.profile?.user?.role || '',
            }
          : {
              id: chat.customer.id,
              fullName: chat.customer.profile?.fullName || '',
              profileImage: chat.customer.profile?.profileImage || '',
              role: chat.customer.profile?.user?.role || '',
            },
      lastMessage:
        chat.messages.length > 0
          ? {
              id: chat.messages[0].id,
              content: chat.messages[0].content,
              isRead: chat.messages[0].isRead,
              createdAt: chat.messages[0].createdAt,
              attachments: chat.messages[0].attachments,
              sender: {
                id: chat.messages[0].sender.id,
                fullName: chat.messages[0].sender.profile?.fullName || '',
                role: chat.messages[0].sender.profile?.user?.role || '',
              },
            }
          : null, // Assign last message if available
      unreadCount: chat._count.messages,
    }));
  }

  async getUserChatById(id: string, user: UserDetail) {
    const chat = await this.db.chat.findFirst({
      where: {
        id,
        OR: [{ customerUserId: user.id }, { technicianUserId: user.id }],
        isDeleted: false,
      },
      include: {
        customer: {
          select: {
            id: true,
            profile: {
              select: { fullName: true, profileImage: true, user: { select: { role: true } } },
            },
          },
        },
        technician: {
          select: {
            id: true,
            profile: {
              select: { fullName: true, profileImage: true, user: { select: { role: true } } },
            },
          },
        },
        messages: {
          select: {
            id: true,
            content: true,
            isRead: true,
            createdAt: true,
            attachments: true,
            sender: {
              select: {
                id: true,
                profile: { select: { fullName: true, user: { select: { role: true } } } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 1, // Fetch only the latest message
        },
        _count: {
          select: {
            messages: {
              where: { isRead: false, from: { not: user.id } }, // Count unread messages for the user
            },
          },
        },
      },
    });
    if (!chat) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, CHAT_ERRORS.CHAT_NOT_FOUND);
    }
    const response = {
      ...chat,
      participant:
        chat.customerUserId === user.id
          ? {
              id: chat.technician.id,
              fullName: chat.technician.profile?.fullName || '',
              profileImage: chat.technician.profile?.profileImage || '',
              role: chat.technician.profile?.user?.role || '',
            }
          : {
              id: chat.customer.id,
              fullName: chat.customer.profile?.fullName || '',
              profileImage: chat.customer.profile?.profileImage || '',
              role: chat.customer.profile?.user?.role || '',
            },
      lastMessage:
        chat.messages.length > 0
          ? {
              id: chat.messages[0].id,
              content: chat.messages[0].content,
              isRead: chat.messages[0].isRead,
              createdAt: chat.messages[0].createdAt,
              attachments: chat.messages[0].attachments,
              sender: {
                id: chat.messages[0].sender.id,
                fullName: chat.messages[0].sender.profile?.fullName || '',
                role: chat.messages[0].sender.profile?.user?.role || '',
              },
            }
          : null, // Assign last message if available
      unreadCount: chat._count.messages,
    };
    return SerializeHttpResponse(
      { data: { chat: response } },
      HttpStatus.OK,
      CHAT_SUCCESS.CHAT_RETRIEVED,
    );
  }
}
