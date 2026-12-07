import { NotificationAction, NotificationType, Prisma } from '@prisma/client';

export class CreateNotificationDto implements Omit<Prisma.NotificationCreateInput, 'notifyUser'> {
  notifyUserId: string;
  read?: boolean = false;
  title: string;
  body: string;
  link?: string;
  action: NotificationAction;
  type: NotificationType;
}
