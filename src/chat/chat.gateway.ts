import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { IProfileUpdated, SocketEvents } from 'src/common/enums/socket';
import { NotificationEntity } from 'src/notification/entities/notification.entity';
import { SocketService } from 'src/socket/socket.service';
import {
  IChatDeleted,
  ISupportChatCreatedPayload,
  ISupportChatStatus,
} from 'src/support-chat/types/support-chat.types';

import { SendMessageDto } from '../message/dto/send-message.dto';
import { RedisService } from '../redis/redis.service';
import { ChatEvents } from './enums/chat.events';
import { IChatCreatedPayload } from './types/chat.types';

@WebSocketGateway({ cors: { origin: '*' } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  protected clients: Map<string, Socket> = new Map();
  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly socketService: SocketService,
  ) {}

  afterInit() {
    this.socketService.setServer(this.server);
  }

  handleConnection(socket: Socket) {
    const userId = socket.handshake.query.userId as string;
    if (userId) this.clients.set(userId, socket);
    this.logger.log(`✅ User connected: ${userId}`);
  }

  handleDisconnect(socket: Socket) {
    const userId = socket.handshake.query.userId as string;
    if (userId) this.clients.delete(userId);
    this.logger.log(`❌ User disconnected: ${userId}`);
  }

  /**
   * Allow a user to join a chat room using chatId
   */
  @SubscribeMessage(SocketEvents.JOIN_CHAT)
  async handleJoinChat(@MessageBody() body: { chatId: string }, @ConnectedSocket() socket: Socket) {
    try {
      socket.join(body.chatId);
      this.server.to(socket.id).emit(SocketEvents.JOINED_CONVERSATION, {
        conversationId: body.chatId,
        message: `You have joined conversation ${body.chatId}`,
      });
      this.logger.log(`👥 User joined chat room: ${body.chatId}`);
    } catch (error) {
      this.logger.error(`Error joining conversation ${body.chatId}:`, error);
    }
  }

  /**
   * Handle message sending in a chat
   */
  @SubscribeMessage(SocketEvents.SEND_MESSAGE)
  async handleMessage(
    @MessageBody() messageData: SendMessageDto,
    @ConnectedSocket() socket: Socket,
  ) {
    socket.to(messageData.chatId).emit(SocketEvents.RECEIVE_MESSAGE, messageData);
    // Store message in Redis cache
    await this.redisService.storeMessage(messageData.chatId, messageData);

    // Publish message event
    await this.redisService.publishMessage(messageData.chatId, messageData);

    this.logger.log(`📨 Message sent in chat ${messageData.chatId}`);
  }

  @SubscribeMessage(SocketEvents.LEAVE_CONVERSATION)
  handleLeaveConversation(
    @MessageBody() body: { chatId: string },
    @ConnectedSocket() socket: Socket,
  ) {
    try {
      socket.leave(body.chatId);
      this.logger.log(`Client ${socket.id} left chat: ${body.chatId}`);
    } catch (error) {
      this.logger.error(`Error leaving chat ${body.chatId}:`, error);
    }
  }

  notifyMessageRead(payload: { readBy: string; chatId: string }) {
    this.server.to(payload.chatId).emit(SocketEvents.MESSAGE_READ, payload);
  }

  emitNotification(userId: string, notification: NotificationEntity) {
    const client = this.clients.get(userId.toString());
    if (client) {
      client.emit(SocketEvents.NEW_NOTIFICATION, notification);
      this.logger.log(`Notification sent to user ${userId}`);
    } else {
      this.logger.log(`No client found for user ${userId}`);
    }
  }

  getSocketIdByUserId(userId: string) {
    return this.clients.get(userId);
  }

  @OnEvent(ChatEvents.CHAT_CREATED)
  handleChatCreated(payload: IChatCreatedPayload) {
    const customerClient = this.clients.get(payload.customerId);
    if (customerClient) {
      customerClient.emit(SocketEvents.NEW_CHAT, payload.customerChatData);
      this.logger.log(`New chat notification sent to customer ${payload.customerId}`);
    }

    const technicianClient = this.clients.get(payload.technicianId);
    if (technicianClient) {
      technicianClient.emit(SocketEvents.NEW_CHAT, payload.technicianChatData);
      this.logger.log(`New chat notification sent to technician ${payload.technicianId}`);
    }
  }

  @OnEvent(ChatEvents.SUPPORT_CHAT_CREATED)
  handleSupportChatCreated(payload: ISupportChatCreatedPayload) {
    // Emit to admin
    this.server
      .to(payload.adminData.adminId)
      .emit(SocketEvents.NEW_SUPPORT_CHAT, payload.adminData);

    // Emit to user
    this.server.to(payload.userData.userId).emit(SocketEvents.NEW_SUPPORT_CHAT, payload.userData);

    const userClient = this.clients.get(payload.userData.userId);

    if (userClient) {
      userClient.emit(SocketEvents.NEW_SUPPORT_CHAT, payload.userData);
      this.logger.log(`New chat notification sent to user ${payload.userData.userId}`);
    }

    const adminClient = this.clients.get(payload.adminData.adminId);
    if (adminClient) {
      adminClient.emit(SocketEvents.NEW_SUPPORT_CHAT, payload.adminData);
      this.logger.log(`New chat notification sent to technician ${payload.adminData.adminId}`);
    }
  }

  @OnEvent(ChatEvents.SUPPORT_CHAT_STATUS_UPDATED)
  handleSupportChatStatus(payload: ISupportChatStatus) {
    this.server.to(payload.id).emit(SocketEvents.SUPPORT_CHAT_STATUS_UPDATED, payload);
  }

  @OnEvent(ChatEvents.CHAT_DELETED)
  handleChatDeleted(payload: IChatDeleted) {
    this.server.to(payload.id).emit(SocketEvents.CHAT_DELETED, payload);
  }

  @OnEvent(SocketEvents.PROFILE_UPDATED)
  handleProfileUpdated(payload: IProfileUpdated) {
    this.logger.log(`Profile updated: ${payload.id}`);
    this.server.emit(SocketEvents.PROFILE_UPDATED, payload);
  }
}
