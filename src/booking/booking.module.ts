import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { ChatModule } from 'src/chat/chat.module';
import { DatabaseModule } from 'src/database/database.module';
import { NotificationModule } from 'src/notification/notification.module';
import { OfferService } from 'src/offer/offer.service';
import { PaginationService } from 'src/utils/pagination';

import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';

@Module({
  imports: [
    DatabaseModule,
    NotificationModule,
    ChatModule,
    MulterModule.register({ dest: './uploads' }),
  ],
  controllers: [BookingController],
  providers: [PaginationService, BookingService, OfferService],
})
export class BookingModule {}
