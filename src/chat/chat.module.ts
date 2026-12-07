import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { DatabaseModule } from 'src/database/database.module';
import { MessageModule } from 'src/message/message.module';
import { RedisModule } from 'src/redis/redis.module';
import { SocketModule } from 'src/socket/socket.module';
import { UsersService } from 'src/users/users.service';
import { PaginationService } from 'src/utils/pagination';

import { RedisService } from '../redis/redis.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';

@Module({
  imports: [DatabaseModule, MessageModule, EventEmitterModule.forRoot(), RedisModule, SocketModule],
  providers: [ChatService, ChatGateway, RedisService, UsersService, PaginationService],
  controllers: [ChatController],
  exports: [ChatService],
})
export class ChatModule {}
