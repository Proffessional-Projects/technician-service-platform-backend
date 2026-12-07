import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { PaginationService } from 'src/utils/pagination';

import { ReviewController } from './review.controller';
import { ReviewService } from './review.service';

@Module({
  controllers: [ReviewController],
  providers: [ReviewService, PaginationService],
  imports: [DatabaseModule],
})
export class ReviewModule {}
