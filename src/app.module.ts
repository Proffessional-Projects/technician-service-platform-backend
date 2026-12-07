import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { AWSMailerModule } from './AWS/mailer.module';
import { BookingModule } from './booking/booking.module';
import { ChatModule } from './chat/chat.module';
import { DatabaseModule } from './database/database.module';
import { InvoiceModule } from './invoice/invoice.module';
import { MessageModule } from './message/message.module';
import { NotificationController } from './notification/notification.controller';
import { NotificationModule } from './notification/notification.module';
import { RedisModule } from './redis/redis.module';
import { ReviewModule } from './review/review.module';
import { SocketModule } from './socket/socket.module';
import { StripeModule } from './stripe/stripe.module';
import { SupportChatModule } from './support-chat/support-chat.module';
import { UploadModule } from './upload/upload.module';
import { UsersModule } from './users/users.module';
import { PaginationService } from './utils/pagination';
import { WebhookModule } from './webhook/webhook.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.development', '.env'],
    }),
    DatabaseModule,
    UsersModule,
    AuthModule,
    AWSMailerModule,
    BookingModule,
    ReviewModule,
    UploadModule,
    ChatModule,
    SupportChatModule,
    RedisModule,
    MessageModule,
    NotificationModule,
    SocketModule,
    StripeModule.forRootAsync(),
    WebhookModule,
    InvoiceModule,
    AdminModule,
  ],
  controllers: [AppController, NotificationController],
  providers: [AppService, ConfigService, PaginationService],
})
export class AppModule {}
