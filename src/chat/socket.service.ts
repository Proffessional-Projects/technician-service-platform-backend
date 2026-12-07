/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';
import { NotificationEntity } from 'src/notification/entities/notification.entity';

@Injectable()
export class SocketService {
  private server: Server;

  setServer(server: Server) {
    this.server = server;
  }

  emitToRoom(room: string, event: string, data: any) {
    this.server.to(room).emit(event, data);
  }

  emitToUser(userId: string, event: string, data: any) {
    this.server.to(userId).emit(event, data);
  }

  emitNotification(userId: string, notification: NotificationEntity) {
    this.emitToUser(userId, 'newNotification', notification);
  }

  notifyMessageRead(payload: { readBy: string; chatId: string }) {
    this.emitToRoom(payload.chatId, 'messageRead', payload);
  }
}
