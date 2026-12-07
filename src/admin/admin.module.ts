import { Module } from '@nestjs/common';
import { AwsSesService } from 'src/AWS/aws-ses.service';
import { DatabaseService } from 'src/database/database.service';
import { NotificationModule } from 'src/notification/notification.module';
import { PaginationService } from 'src/utils/pagination';

import { DatabaseModule } from '../database/database.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminSearchController } from './controllers/admin-search.controller';
import { BookingSearchService } from './services/booking-search.service';
import { InvoiceSearchService } from './services/invoice-search.service';
import { SearchRegistry } from './services/search-registry.service';
import { UserSearchService } from './services/user-search.service';

@Module({
  imports: [DatabaseModule, NotificationModule],
  controllers: [AdminController, AdminSearchController],
  providers: [
    AdminService,
    DatabaseService,
    PaginationService,
    AwsSesService,
    SearchRegistry,
    UserSearchService,
    BookingSearchService,
    InvoiceSearchService,
  ],
})
export class AdminModule {
  constructor(
    private readonly searchRegistry: SearchRegistry,
    private readonly userSearchService: UserSearchService,
    private readonly bookingSearchService: BookingSearchService,
    private readonly invoiceSearchService: InvoiceSearchService,
  ) {
    // Register search services
    this.searchRegistry.register(this.userSearchService);
    this.searchRegistry.register(this.bookingSearchService);
    this.searchRegistry.register(this.invoiceSearchService);
  }
}
