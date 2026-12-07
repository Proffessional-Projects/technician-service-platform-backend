import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { Config } from 'src/constants/config';

import { SendMessageDto } from '../message/dto/send-message.dto';

@Injectable()
export class RedisService implements OnModuleDestroy, OnModuleInit {
  private client: RedisClientType;
  private isConnected = false;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    this.client = createClient({
      url: `redis://${this.configService.get(Config.REDIS_HOST)}:${this.configService.get(Config.REDIS_PORT)}`,
    });

    await this.client.connect();
    this.isConnected = true;
    Logger.log('✅ Connected to Redis server');

    this.client.on('error', (err) => {
      Logger.error('❌ Redis Client Error:', err);
    });
  }

  async onModuleDestroy() {
    if (this.isConnected) {
      await this.client.disconnect();
      Logger.log('🚀 Disconnected from Redis');
    }
  }

  /**
   * Publish a message to a chat room using chatId
   */
  async publishMessage(chatId: string, message: SendMessageDto): Promise<void> {
    try {
      await this.client.publish(chatId, JSON.stringify(message));
      Logger.log(`📢 Message published to chat room ${chatId}`);
    } catch (error) {
      Logger.error('❌ Error publishing message:', error);
    }
  }

  /**
   * Store a message in Redis for quick retrieval
   */
  async storeMessage(chatId: string, message: SendMessageDto) {
    try {
      const reply = await this.client.rPush(`chat:${chatId}`, JSON.stringify(message));
      Logger.log(`💾 Message stored in chat ${chatId}`);
      return reply;
    } catch (err) {
      Logger.error('❌ Error storing message:', err);
      throw err;
    }
  }

  /**
   * Retrieve messages from a chat room using chatId
   */
  async getMessages(chatId: string): Promise<SendMessageDto[]> {
    try {
      const messages = await this.client.lRange(`chat:${chatId}`, 0, -1);
      return messages.map((message) => JSON.parse(message));
    } catch (err) {
      Logger.error('❌ Error retrieving messages:', err);
      throw err;
    }
  }

  /**
   * Subscribe to a chat room to listen for new messages
   */
  async subscribeToChat(chatId: string): Promise<void> {
    try {
      await this.client.subscribe(chatId, (message) => {
        Logger.log(`📩 Message received in chat ${chatId}: ${message}`);
      });
      Logger.log(`🔔 Subscribed to chat room: ${chatId}`);
    } catch (error) {
      Logger.error('❌ Error subscribing to Redis chat:', error);
    }
  }

  /**
   * Unsubscribe from a chat room
   */
  async unsubscribeFromChat(chatId: string): Promise<void> {
    try {
      await this.client.unsubscribe(chatId);
      Logger.log(`🔕 Unsubscribed from chat room: ${chatId}`);
    } catch (error) {
      Logger.error('❌ Error unsubscribing from Redis chat:', error);
    }
  }
}
