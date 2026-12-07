import { Module } from '@nestjs/common';
import { ChatGateway } from 'src/chat/chat.gateway';
import { ChatModule } from 'src/chat/chat.module';
import { DatabaseService } from 'src/database/database.service';
import { RedisModule } from 'src/redis/redis.module';
import { PaginationService } from 'src/utils/pagination';

import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';

@Module({
  imports: [ChatModule, RedisModule],
  controllers: [NotificationController],
  providers: [NotificationService, DatabaseService, PaginationService, ChatGateway],
  exports: [NotificationService],
})
export class NotificationModule {}
