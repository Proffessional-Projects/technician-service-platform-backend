import { HttpStatus, Injectable } from '@nestjs/common';
import { Notification } from '@prisma/client';
import { ChatGateway } from 'src/chat/chat.gateway';
import { NotificationReadStatus } from 'src/common/enums/notification';
import { NOTIFICATION_SUCCESS } from 'src/constants/success/notification';
import { DatabaseService } from 'src/database/database.service';
import { PaginationService } from 'src/utils/pagination';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { CreateNotificationDto } from './dto/create-notification.dto';
import { MarkReadDto } from './dto/mark-read.dto';
import { NotificationPaginationDto } from './dto/notification-pagination.dto';
import { GetAllNotificationEntity, NotificationEntity } from './entities/notification.entity';

@Injectable()
export class NotificationService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly paginationService: PaginationService,
    private readonly chatGateway: ChatGateway,
  ) {}

  async findAll(userId: string, paginationDto: NotificationPaginationDto) {
    const whereCondition = {
      notifyUserId: userId,
      ...(paginationDto.type && { read: paginationDto.type === NotificationReadStatus.READ }), // Filter by read/unread status
    };

    const notifications = await this.paginationService.paginate<'Notification', Notification>(
      this.databaseService,
      {
        model: 'Notification',
        paginationDto: paginationDto,
        where: whereCondition,
      },
    );
    const unreadCount = (await this.getUnreadCount(userId))['data']['unreadCount'];
    notifications['unreadCount'] = unreadCount;

    return SerializeHttpResponse(
      { data: new GetAllNotificationEntity(notifications) },
      HttpStatus.OK,
      NOTIFICATION_SUCCESS.NOTIFICATION_RETRIEVED,
    );
  }

  async getUnreadCount(userId: string) {
    const count = await this.databaseService.notification.count({
      where: { notifyUserId: userId, read: false },
    });

    return SerializeHttpResponse(
      { unreadCount: count },
      HttpStatus.OK,
      NOTIFICATION_SUCCESS.UNREAD_COUNT_RETRIEVED,
    );
  }

  async createNotification(payload: CreateNotificationDto) {
    const notification: NotificationEntity = await this.databaseService.notification.create({
      data: payload,
    });

    // Emit to FE (without unreadCount, handle unread count in FE)
    this.chatGateway.emitNotification(payload.notifyUserId, notification);

    return SerializeHttpResponse(
      notification,
      HttpStatus.CREATED,
      NOTIFICATION_SUCCESS.NOTIFICATION_CREATED,
    );
  }

  async markRead(userId: string, payload: MarkReadDto) {
    const updatedNotifications = await this.databaseService.notification.updateMany({
      where: {
        ...(payload.id ? { id: { equals: payload.id } } : {}),
        notifyUserId: userId,
        read: false,
      },
      data: { read: true },
    });

    return SerializeHttpResponse(
      { updatedCount: updatedNotifications.count },
      HttpStatus.OK,
      NOTIFICATION_SUCCESS.MARK_NOTIFICATION_READ,
    );
  }
}
