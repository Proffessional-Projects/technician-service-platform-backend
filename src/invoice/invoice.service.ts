import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginationService } from 'src/utils/pagination';

import { DatabaseService } from './../database/database.service';
import { InvoicePaginationDto } from './dto/invoice-pagination.dto';

@Injectable()
export class InvoiceService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly paginationService: PaginationService,
  ) {}
  async findAll(whereClause: Prisma.BookingInvoiceWhereInput, paginationDto: InvoicePaginationDto) {
    return this.paginationService.paginate<
      'BookingInvoice',
      Prisma.BookingInvoiceGetPayload<{
        include: {
          booking: true;
        };
      }>
    >(this.databaseService, {
      model: 'BookingInvoice',
      where: whereClause,
      include: {
        booking: {
          include: {
            customer: { include: { user: { select: { profile: true, id: true, email: true } } } },
            technician: { include: { user: { select: { profile: true, id: true, email: true } } } },
          },
        },
      },
      paginationDto,
    });
  }

  findOne(id: string) {
    return this.databaseService.bookingInvoice.findFirst({
      where: { id },
      include: {
        booking: {
          include: {
            customer: { include: { user: { select: { profile: true, id: true, email: true } } } },
            technician: { include: { user: { select: { profile: true, id: true, email: true } } } },
          },
        },
      },
    });
  }

  remove(id: number) {
    return `This action removes a #${id} invoice`;
  }
}
