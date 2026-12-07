import { Module } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import { RedisService } from 'src/redis/redis.service';
import { UploadService } from 'src/upload/upload.service';
import { UsersService } from 'src/users/users.service';
import { PaginationService } from 'src/utils/pagination';

import { ChatGateway } from '../chat/chat.gateway';
import { ChatService } from '../chat/chat.service';
import { MessageController } from './message.controller';
import { MessageService } from './message.service';

@Module({
  controllers: [MessageController],
  providers: [
    MessageService,
    DatabaseService,
    UploadService,
    ChatService,
    ChatGateway,
    RedisService,
    UsersService,
    PaginationService,
  ],
  exports: [MessageService],
})
export class MessageModule {}
