import { ApiProperty } from '@nestjs/swagger';
import { Notification, NotificationAction, NotificationType } from '@prisma/client';
import { PaginationEntity } from 'src/booking/entities/booking.entity';

export class NotificationEntity implements Notification {
  constructor(partial: Partial<NotificationEntity>) {
    Object.assign(this, partial);
  }
  @ApiProperty()
  id: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  notifyUserId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  body: string;

  @ApiProperty()
  link: string;

  @ApiProperty({ enum: NotificationAction })
  action: NotificationAction;

  @ApiProperty({ enum: NotificationType })
  type: NotificationType;

  @ApiProperty()
  read: boolean;
}

class NotificationPaginationEntity extends PaginationEntity {
  @ApiProperty()
  unreadCount: number;
}
export class GetAllNotificationEntity {
  constructor(
    partial: Partial<{ data: NotificationEntity[]; meta: NotificationPaginationEntity }>,
  ) {
    Object.assign(this, partial);
  }

  @ApiProperty({ type: [NotificationEntity] })
  data: NotificationEntity[];

  @ApiProperty({ type: NotificationPaginationEntity })
  meta: NotificationPaginationEntity;
}
