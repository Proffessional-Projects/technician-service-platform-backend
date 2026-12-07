import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { StripeModule } from 'src/stripe/stripe.module';
import { UsersModule } from 'src/users/users.module';
import { PaginationService } from 'src/utils/pagination';

import { InvoiceController } from './invoice.controller';
import { InvoiceService } from './invoice.service';

@Module({
  imports: [DatabaseModule, UsersModule, StripeModule.forRootAsync()],
  controllers: [InvoiceController],
  providers: [InvoiceService, PaginationService],
})
export class InvoiceModule {}
