import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { DatabaseModule } from 'src/database/database.module';
import { RedisService } from 'src/redis/redis.service';
import { SocketModule } from 'src/socket/socket.module';
import { UploadModule } from 'src/upload/upload.module';

import { SupportChatController } from './support-chat.controller';
import { SupportChatService } from './support-chat.service';

@Module({
  imports: [DatabaseModule, EventEmitterModule.forRoot(), UploadModule, SocketModule],
  controllers: [SupportChatController],
  providers: [SupportChatService, RedisService],
  exports: [SupportChatService],
})
export class SupportChatModule {}
